import { Outlet } from 'react-router-dom';

export default function Layout({ children }) {
  return (
    <div className="flex flex-col min-h-screen">
      {children}
      <Outlet />
    </div>
  );
}
