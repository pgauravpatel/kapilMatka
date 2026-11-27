import { RouterProvider } from 'react-router-dom';
import AuthProvider from './providers/AuthProvider';
import QueryProvider from './providers/QueryProvider';
import { router } from './router';
export default function App(){return <AuthProvider><QueryProvider><RouterProvider router={router}/></QueryProvider></AuthProvider>}
