import { Router } from 'express';
import bcrypt from 'bcryptjs';
import authenticate from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';

const router = Router();
const adminOnly = authorizeRole('admin', 'superadmin');
const superadminOnly = authorizeRole('superadmin');
const manageableRoles = ['user', 'expert'];
const accountStatuses = ['active', 'disabled', 'banned'];

function fail(status, code, message) {
  return Object.assign(new Error(message), { status, code });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateAccount(body, { passwordRequired = false } = {}) {
  const username = String(body.username || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const mobile = String(body.mobile || '').trim();
  const password = body.password;

  if (username.length < 3 || username.length > 30) throw fail(400, 'VALIDATION_ERROR', 'Username must be 3 to 30 characters');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) throw fail(400, 'VALIDATION_ERROR', 'Enter a valid email address');
  if (!/^\+?[0-9]{10,15}$/.test(mobile)) throw fail(400, 'VALIDATION_ERROR', 'Enter a valid mobile number');
  if ((passwordRequired || password !== undefined) && (typeof password !== 'string' || password.length < 8 || password.length > 72)) {
    throw fail(400, 'VALIDATION_ERROR', 'Password must be 8 to 72 characters');
  }
  return { username, email, mobile, password };
}

async function ensureUniqueAccount({ username, email, mobile }, exceptId) {
  const filter = { $or: [{ username }, { email }, { mobile }] };
  if (exceptId) filter._id = { $ne: exceptId };
  if (await User.exists(filter)) throw fail(409, 'DUPLICATE_ACCOUNT', 'Username, mobile, or email is already registered');
}

router.use(authenticate, adminOnly);

router.get('/users', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const filter = search
      ? { $or: ['username', 'email', 'mobile'].map(field => ({ [field]: new RegExp(escapeRegex(search), 'i') })) }
      : {};
    const globalTotalQuery = search ? User.countDocuments({}) : null;
    const [users, total, globalTotal, active] = await Promise.all([
      User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
      globalTotalQuery || Promise.resolve(null),
      User.countDocuments({ status: 'active' }),
    ]);
    res.json({
      success: true,
      data: {
        users,
        counts: { total: globalTotal ?? total, active },
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!manageableRoles.includes(body.role)) throw fail(400, 'VALIDATION_ERROR', 'Role must be user or expert');
    const user = await User.findById(req.params.id);
    if (!user || !manageableRoles.includes(user.role)) throw fail(404, 'USER_NOT_FOUND', 'Manageable user not found');
    user.role = body.role;
    user.expertsForumPostingEnabled = body.role === 'expert';
    await user.save();
    await AuditLog.create({
      actorUserId: req.user._id,
      targetUserId: user._id,
      action: body.role === 'expert' ? 'UPGRADE_USER_TO_EXPERT' : 'DOWNGRADE_EXPERT_TO_USER',
      metadata: { role: body.role },
    });
    res.json({ success: true, message: 'User role updated', data: { user: user.toJSON() } });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id/experts-permission', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (typeof body.enabled !== 'boolean') throw fail(400, 'VALIDATION_ERROR', 'enabled must be a boolean');
    const user = await User.findById(req.params.id);
    if (!user || !manageableRoles.includes(user.role)) throw fail(404, 'USER_NOT_FOUND', 'Manageable user not found');
    user.role = body.enabled ? 'expert' : 'user';
    user.expertsForumPostingEnabled = body.enabled;
    await user.save();
    await AuditLog.create({
      actorUserId: req.user._id,
      targetUserId: user._id,
      action: body.enabled ? 'GRANT_EXPERT_PERMISSION' : 'REVOKE_EXPERT_PERMISSION',
      metadata: { enabled: body.enabled, role: user.role },
    });
    res.json({ success: true, message: req.body.enabled ? 'Permission granted' : 'Permission revoked', data: { user: user.toJSON() } });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!accountStatuses.includes(body.status)) throw fail(400, 'VALIDATION_ERROR', 'Invalid account status');
    const user = await User.findById(req.params.id);
    if (!user || !manageableRoles.includes(user.role)) throw fail(404, 'USER_NOT_FOUND', 'Manageable user not found');
    user.status = body.status;
    await user.save();
    await AuditLog.create({ actorUserId: req.user._id, targetUserId: user._id, action: 'UPDATE_USER_STATUS', metadata: { status: user.status } });
    res.json({ success: true, message: 'User status updated', data: { user: user.toJSON() } });
  } catch (error) {
    next(error);
  }
});

router.get('/admins', superadminOnly, async (_req, res, next) => {
  try {
    const users = await User.find({ role: 'admin' }).select('-passwordHash').sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: { users } });
  } catch (error) {
    next(error);
  }
});

router.post('/admins', superadminOnly, async (req, res, next) => {
  try {
    const account = validateAccount(req.body || {}, { passwordRequired: true });
    await ensureUniqueAccount(account);
    const user = await User.create({
      username: account.username,
      email: account.email,
      mobile: account.mobile,
      passwordHash: await bcrypt.hash(account.password, 12),
      role: 'admin',
      status: 'active',
    });
    await AuditLog.create({ actorUserId: req.user._id, targetUserId: user._id, action: 'CREATE_ADMIN_ACCOUNT' });
    res.status(201).json({ success: true, message: 'Admin account created', data: { user: user.toJSON() } });
  } catch (error) {
    next(error);
  }
});

router.patch('/admins/:id', superadminOnly, async (req, res, next) => {
  try {
    const body = req.body || {};
    const admin = await User.findOne({ _id: req.params.id, role: 'admin' }).select('+passwordHash');
    if (!admin) throw fail(404, 'ADMIN_NOT_FOUND', 'Admin account not found');
    const allowed = ['username', 'email', 'mobile', 'password', 'status'];
    if (Object.keys(body).some(key => !allowed.includes(key))) throw fail(400, 'VALIDATION_ERROR', 'Unsupported admin account field');
    if (['username', 'email', 'mobile'].some(key => body[key] !== undefined)) {
      const account = validateAccount({ ...admin.toObject(), ...body });
      await ensureUniqueAccount(account, admin._id);
      admin.username = account.username;
      admin.email = account.email;
      admin.mobile = account.mobile;
    }
    if (body.password !== undefined) {
      const { password } = validateAccount({ ...admin.toObject(), password: body.password });
      admin.passwordHash = await bcrypt.hash(password, 12);
    }
    if (body.status !== undefined) {
      if (!['active', 'disabled'].includes(body.status)) throw fail(400, 'VALIDATION_ERROR', 'Admin status must be active or disabled');
      admin.status = body.status;
    }
    await admin.save();
    await AuditLog.create({ actorUserId: req.user._id, targetUserId: admin._id, action: 'UPDATE_ADMIN_ACCOUNT', metadata: { status: admin.status } });
    res.json({ success: true, message: 'Admin account updated', data: { user: admin.toJSON() } });
  } catch (error) {
    next(error);
  }
});

router.delete('/admins/:id', superadminOnly, async (req, res, next) => {
  try {
    const admin = await User.findOneAndDelete({ _id: req.params.id, role: 'admin' });
    if (!admin) throw fail(404, 'ADMIN_NOT_FOUND', 'Admin account not found');
    await AuditLog.create({ actorUserId: req.user._id, targetUserId: admin._id, action: 'DELETE_ADMIN_ACCOUNT' });
    res.json({ success: true, message: 'Admin account deleted', data: {} });
  } catch (error) {
    next(error);
  }
});

export default router;
