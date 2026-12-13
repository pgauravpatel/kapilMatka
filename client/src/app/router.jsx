import { createBrowserRouter } from 'react-router-dom';
import SocialMarketingLayout from './layouts/SocialMarketingLayout';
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
import ForumRulesPage from '../pages/ForumRulesPage';
import UserProfilePage from '../pages/UserProfilePage';
import NotFoundPage from '../pages/NotFoundPage';
import AdminDashboard from '../pages/AdminDashboard';
import MarketOwnerDashboard from '../pages/MarketOwnerDashboard';
import ProtectedRoute from '../components/common/ProtectedRoute';
import RouteErrorPage from '../components/common/RouteErrorPage';
import '../components/common/RouteErrorPage.css';

export const router=createBrowserRouter([{element:<SocialMarketingLayout/>,children:[
 {element:<MainLayout/>,children:[
 {path:'/',element:<HomePage/>},{path:'/markets/:marketSlug/chart',element:<MarketChartPage/>},{path:'/guessing-forum',element:<GuessingForumPage/>},{path:'/guessing-forum/rules',element:<ForumRulesPage/>},{path:'/experts-forum',element:<ExpertsForumPage/>},{path:'/experts-forum/rules',element:<ForumRulesPage experts/>},{path:'/account',element:<ProtectedRoute><UserProfilePage/></ProtectedRoute>},{path:'/account/rewards',element:<ProtectedRoute><UserProfilePage rewards/></ProtectedRoute>},{path:'/admin',element:<ProtectedRoute roles={['admin','superadmin']}><AdminDashboard/></ProtectedRoute>},{path:'/market-owner',element:<ProtectedRoute roles={['marketOwner']}><HomePage/></ProtectedRoute>},{path:'/market-owner/results',element:<ProtectedRoute roles={['marketOwner']}><MarketOwnerDashboard/></ProtectedRoute>},{path:'*',element:<NotFoundPage/>}
 ],errorElement:<RouteErrorPage/>},{element:<ProtectedRoute roles={['superadmin']}><EmailConfigurationPage/></ProtectedRoute>,path:'/admin/email-configuration',errorElement:<RouteErrorPage/>},{element:<AuthLayout/>,children:[{path:'/login',element:<LoginPage/>},{path:'/register',element:<RegisterPage/>},{path:'/forgot-password',element:<ForgotPasswordPage/>}],errorElement:<RouteErrorPage/>}
],errorElement:<RouteErrorPage/>}]);
