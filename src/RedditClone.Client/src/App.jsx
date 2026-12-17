import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSite } from './site';
import Layout from './components/Layout';
import { Blank } from './components/UI';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import Communities from './pages/Communities';
import Community from './pages/Community';
import CommunityEditor from './pages/CreateCommunity';
import PostDetail from './pages/PostDetail';
import PostEditor from './pages/CreatePost';
import EditPost from './pages/EditPost';

function RequireAccount({ children }) {
  const { user } = useSite();
  const { pathname, search, hash } = useLocation();
  return user ? children : <Navigate to="/login" replace state={{ from: pathname + search + hash }}/>;
}

const names = {
  '/': 'Главная', '/login': 'Вход', '/register': 'Регистрация', '/search': 'Поиск',
  '/saved': 'Сохранённое', '/subscriptions': 'Подписки', '/communities': 'Сообщества',
  '/communities/create': 'Новое сообщество', '/posts/create': 'Новая публикация'
};

export default function App() {
  const { user } = useSite();
  const { pathname } = useLocation();
  useEffect(() => {
    const title = names[pathname] || (pathname.startsWith('/users/') ? 'Профиль'
      : pathname.startsWith('/communities/') ? 'Сообщество' : 'Публикация');
    document.title = title + ' — RedditClone';
  }, [pathname]);

  return <Layout>
    <Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/search" element={<Home mode="search"/>}/>
      <Route path="/subscriptions" element={<RequireAccount><Home mode="subscribed"/></RequireAccount>}/>
      <Route path="/saved" element={<RequireAccount><Home mode="saved"/></RequireAccount>}/>
      <Route path="/login" element={user ? <Navigate to="/" replace/> : <Login/>}/>
      <Route path="/register" element={user ? <Navigate to="/" replace/> : <Register/>}/>
      <Route path="/users/:id" element={<Profile/>}/>
      <Route path="/profile" element={<RequireAccount><Navigate to={'/users/' + user?.id} replace/></RequireAccount>}/>
      <Route path="/communities" element={<Communities/>}/>
      <Route path="/communities/create" element={<RequireAccount><CommunityEditor/></RequireAccount>}/>
      <Route path="/communities/:id" element={<Community/>}/>
      <Route path="/communities/:id/edit" element={<RequireAccount><CommunityEditor/></RequireAccount>}/>
      <Route path="/posts/create" element={<RequireAccount><PostEditor/></RequireAccount>}/>
      <Route path="/posts/:id" element={<PostDetail/>}/>
      <Route path="/posts/:id/edit" element={<RequireAccount><EditPost/></RequireAccount>}/>
      <Route path="*" element={<Blank title="Страница не найдена" to="/" label="К ленте"/>}/>
    </Routes>
  </Layout>;
}
