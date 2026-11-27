import { createBrowserRouter } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import AuthLayout from './layouts/AuthLayout';
import HomePage from '../pages/HomePage';
import MarketChartPage from '../pages/MarketChartPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import EmailConfigurationPage from '../pages/EmailConfigurationPage';
import GuessingForumPage from '../pages/GuessingForumPage';
import ExpertsForumPage from '../pages/ExpertsForumPage';
import UserProfilePage from '../pages/UserProfilePage';
import NotFoundPage from '../pages/NotFoundPage';
import AdminDashboard from '../pages/AdminDashboard';
import MarketOwnerDashboard from '../pages/MarketOwnerDashboard';
import ProtectedRoute from '../components/common/ProtectedRoute';

export const router=createBrowserRouter([{element:<MainLayout/>,children:[
 {path:'/',element:<HomePage/>},{path:'/markets/:marketSlug/chart',element:<MarketChartPage/>},{path:'/guessing-forum',element:<GuessingForumPage/>},{path:'/experts-forum',element:<ExpertsForumPage/>},{path:'/account',element:<ProtectedRoute><UserProfilePage/></ProtectedRoute>},{path:'/account/rewards',element:<ProtectedRoute><UserProfilePage rewards/></ProtectedRoute>},{path:'/admin',element:<ProtectedRoute roles={['admin','superadmin']}><AdminDashboard/></ProtectedRoute>},{path:'/market-owner',element:<ProtectedRoute roles={['marketOwner']}><HomePage/></ProtectedRoute>},{path:'/market-owner/results',element:<ProtectedRoute roles={['marketOwner']}><MarketOwnerDashboard/></ProtectedRoute>},{path:'*',element:<NotFoundPage/>}
]},{element:<ProtectedRoute roles={['superadmin']}><EmailConfigurationPage/></ProtectedRoute>,path:'/admin/email-configuration'},{element:<AuthLayout/>,children:[{path:'/login',element:<LoginPage/>},{path:'/register',element:<RegisterPage/>},{path:'/forgot-password',element:<ForgotPasswordPage/>}]}]);
