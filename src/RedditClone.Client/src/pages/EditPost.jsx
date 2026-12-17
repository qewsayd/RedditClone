import { useParams } from 'react-router-dom';
import { useSite } from '../site';
import useResource from '../useResource';
import { Failure, Loading } from '../components/UI';
import PostEditor from './CreatePost';

export default function EditPost() {
  const { id } = useParams();
  const { user } = useSite();
  const post = useResource('/posts/' + id, user.id);
  if (post.error) return <Failure error={post.error} retry={post.reload}/>;
  if (!post.data) return <Loading/>;
  if (!post.data.canEdit) return <Failure error="Редактировать публикацию может только автор."
    to={'/posts/' + id} label="К публикации"/>;
  return <PostEditor key={id} post={post.data}/>;
}
