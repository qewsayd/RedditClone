import { useParams } from 'react-router-dom';
import { useSite } from '../site';
import useResource from '../useResource';
import { BackLink, Failure, Loading } from '../components/UI';
import PostCard from '../components/PostCard';
import Discussion from '../components/Discussion';
import CommunityInfo from '../components/CommunityInfo';

export default function PostDetail() {
  const { id } = useParams();
  const { user, groups } = useSite();
  const post = useResource('/posts/' + id, user?.id || 0, true);
  if (post.error) return <Failure error={post.error} retry={post.reload}/>;
  if (!post.data) return <Loading/>;
  const group = groups.data?.find(g => g.id === post.data.communityId);
  return <div className="columns">
    <div className="stack">
      <BackLink/>
      <PostCard key={id} detail post={post.data} change={patch => post.mutate(item => ({ ...item, ...patch }))}/>
      <Discussion key={'thread-' + id} post={post.data} refreshPost={post.reload}/>
    </div>
    {group && <aside className="rail"><CommunityInfo group={group}/></aside>}
  </div>;
}
