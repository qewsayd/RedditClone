import { Link, useParams } from 'react-router-dom';
import { Pencil, Plus, SquarePen } from 'lucide-react';
import { useSite } from '../site';
import { PageActions, useMobile } from '../components/Mobile';
import { Avatar, BackLink, Failure, Loading, Subscribe, postCount, subscribers } from '../components/UI';
import CommunityInfo from '../components/CommunityInfo';
import Feed from '../components/Feed';

export default function Community() {
  const { id } = useParams();
  const WritePost = useMobile() ? SquarePen : Plus;
  const { groups } = useSite();
  const group = groups.data?.find(g => g.id === Number(id));
  if (groups.error) return <Failure error={groups.error} retry={groups.reload}/>;
  if (!groups.data) return <Loading/>;
  if (!group) return <Failure error="Сообщество не найдено" to="/communities" label="К списку сообществ"/>;
  return <div className="stack">
    <BackLink to="/communities">Все сообщества</BackLink>
    <section className="panel identity">
      <div className="cover" />
      <div className="identity-body">
        <div className="identity-top">
          <Avatar group={group} size={78}/>
          <PageActions><div className="buttons group-actions">
            {group.isOwner && <Link className="icon-btn outline" title="Редактировать сообщество"
              aria-label="Редактировать сообщество" to={'/communities/' + id + '/edit'}><Pencil size={17}/></Link>}
            <Subscribe group={group}/>
            <Link to={'/posts/create?community=' + id} className="btn primary small" aria-label="Новый пост"><WritePost size={17}/><span>Новый пост</span></Link>
          </div></PageActions>
        </div>
        <h1>{group.title}</h1>
        <div className="meta"><span>r/{group.name}</span>·<span>{subscribers(group.subscriberCount)}</span>·<span>{postCount(group.postCount)}</span></div>
        {group.description && <p className="bio">{group.description}</p>}
      </div>
    </section>
    <div className="columns group-columns">
      <Feed key={id} groupId={group.id}/>
      <aside className="rail"><CommunityInfo group={group} key={id} compact/></aside>
    </div>
  </div>;
}
