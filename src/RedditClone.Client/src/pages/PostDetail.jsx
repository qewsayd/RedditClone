import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [postUserVote, setPostUserVote] = useState(0);
  const [commentUserVotes, setCommentUserVotes] = useState({}); // commentId -> 1, -1 или 0

  useEffect(() => {
    Promise.all([api.get(`/posts/${id}`), api.get(`/comments/post/${id}`)])
      .then(([postRes, commentsRes]) => {
        setPost(postRes.data);
        setComments(commentsRes.data);
        return fetchUserVotes();
      })
      .then(() => {
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, [id]);

  const fetchUserVotes = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    // Голос пользователя за пост
    try {
      const res = await api.get(`/votes/post/${id}/user`);
      setPostUserVote(res.data.userVote);
    } catch (e) {
      setPostUserVote(0);
    }

    // Голоса пользователя за комментарии
    const votes = {};
    await Promise.all(
      comments.map(async (c) => {
        try {
          const res = await api.get(`/votes/comment/${c.id}/user`);
          votes[c.id] = res.data.userVote;
        } catch (e) {
          votes[c.id] = 0;
        }
        // Также для ответов
        if (c.replies) {
          c.replies.forEach((r) => {
            votes[r.id] = 0;
          });
        }
      })
    );
    setCommentUserVotes(votes);
  };

  const handleVotePost = async (value) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await api.post(`/votes/post/${id}`, { value });
      setPost((prev) => (prev ? { ...prev, score: response.data.score } : prev));
      setPostUserVote(response.data.userVote);
    } catch (err) {
      console.error(err);
    }
  };

  const handleVoteComment = async (commentId, value) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await api.post(`/votes/comment/${commentId}`, { value });
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, score: response.data.score } : c
        )
      );
      setCommentUserVotes((prev) => ({ ...prev, [commentId]: response.data.userVote }));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      const response = await api.post('/comments', {
        content: newComment,
        postId: parseInt(id),
        parentCommentId: replyingTo
      });
      setComments([...comments, response.data]);
      setNewComment('');
      setReplyingTo(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePost = async () => {
    if (!window.confirm('Удалить эту публикацию?')) return;
    setDeleting(true);
    try {
      await api.delete(`/posts/${id}`);
      navigate('/');
    } catch (err) {
      console.error(err);
      setDeleting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('Удалить этот комментарий?')) return;
    try {
      await api.delete(`/comments/${commentId}`);
      setComments(comments.filter((c) => c.id !== commentId));
      setCommentUserVotes((prev) => {
        const { [commentId]: _, ...rest } = prev;
        return rest;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const isOwner = post && post.authorId === parseInt(localStorage.getItem('userId') || '0');
  const isLoggedIn = !!localStorage.getItem('token');

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
        <p className="mt-4 text-gray-600">Загрузка публикации...</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="text-center py-20">
        <p className="text-red-600">Публикация не найдена</p>
        <Link to="/" className="text-orange-600 hover:underline">
          На главную
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-6 px-4">
      <div className="flex gap-4">
        {/* Голосование за пост */}
        <div className="flex flex-col items-center gap-1">
          <button
            onClick={() => isLoggedIn && handleVotePost(1)}
            disabled={!isLoggedIn || postUserVote === 1}
            className={`w-8 h-8 rounded flex items-center justify-center transition ${
              postUserVote === 1
                ? 'bg-orange-600 text-white'
                : 'bg-gray-100 text-gray-500 hover:bg-orange-200 disabled:opacity-50'
            }`}
          >
            ▲
          </button>
          <div className="text-lg font-bold text-gray-800">{post.score}</div>
          <button
            onClick={() => isLoggedIn && handleVotePost(-1)}
            disabled={!isLoggedIn || postUserVote === -1}
            className={`w-8 h-8 rounded flex items-center justify-center transition ${
              postUserVote === -1
                ? 'bg-orange-600 text-white'
                : 'bg-gray-100 text-gray-500 hover:bg-orange-200 disabled:opacity-50'
            }`}
          >
            ▼
          </button>
        </div>

        <div className="flex-1">
          <div className="flex items-center gap-3 mb-6">
            <Link to="/" className="text-sm text-gray-600 hover:text-gray-900">
              ← Назад
            </Link>
            <h1 className="text-2xl font-bold">{post.title}</h1>
            <div className="ml-auto flex items-center gap-2">
              {isOwner && (
                <Link
                  to={`/posts/${id}/edit`}
                  className="text-sm text-gray-600 hover:text-gray-900"
                >
                  Редактировать
                </Link>
              )}
              {isOwner && (
                <button
                  onClick={handleDeletePost}
                  disabled={deleting}
                  className="text-sm text-red-600 hover:text-red-800 disabled:opacity-50"
                >
                  {deleting ? 'Удаление...' : 'Удалить'}
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-sm text-gray-500">{post.author?.username}</span>
              <span className="text-xs text-gray-400">•</span>
              <span className="text-xs text-gray-400">
                {new Date(post.createdAt).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric'
                })}
              </span>
            </div>

            {post.content && (
              <div className="text-gray-800 leading-relaxed mb-4 whitespace-pre-line">
                {post.content}
              </div>
            )}

            {post.imageUrl && (
              <img
                src={post.imageUrl}
                alt="Пост"
                className="w-full h-64 object-cover rounded-lg mb-4 bg-gray-100"
              />
            )}

            {post.linkUrl && (
              <a
                href={post.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block px-4 py-2 bg-orange-50 border border-orange-200 rounded-lg text-orange-700 text-sm hover:bg-orange-100 transition"
              >
                🔗 Открыть ссылку: {post.linkUrl}
              </a>
            )}

            <div className="pt-4 border-t border-gray-100 flex items-center gap-4 text-gray-500 text-sm">
              <span>{post.community?.title}</span>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center gap-3 mb-4">
              <h3 className="text-lg font-bold">Комментарии ({comments.length})</h3>
            </div>

            {isLoggedIn ? (
              <form onSubmit={handleAddComment} className="mb-6 space-y-3">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder={replyingTo ? 'Ответить на комментарий...' : 'Написать комментарий...'}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 transition font-medium disabled:opacity-50"
                    disabled={!newComment.trim()}
                  >
                    Отправить
                  </button>
                  {replyingTo && (
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900"
                    >
                      Отмена
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center text-sm text-gray-600 mb-6">
                Войдите, чтобы оставлять комментарии
              </div>
            )}

            <div className="space-y-4">
              {comments.map((comment) => (
                <div key={comment.id} className="border-b border-gray-100 pb-4 last:border-0 last:pb-0">
                  <div className="flex gap-3">
                    {/* Голосование за комментарий */}
                    <div className="flex flex-col items-center gap-1 mt-1">
                      <button
                        onClick={() => isLoggedIn && handleVoteComment(comment.id, 1)}
                        disabled={!isLoggedIn || commentUserVotes[comment.id] === 1}
                        className={`w-6 h-6 rounded flex items-center justify-center text-[10px] transition ${
                          commentUserVotes[comment.id] === 1
                            ? 'bg-orange-600 text-white'
                            : 'bg-gray-100 text-gray-500 hover:bg-orange-200 disabled:opacity-50'
                        }`}
                      >
                        ▲
                      </button>
                      <div className="text-xs font-bold text-gray-800">{comment.score}</div>
                      <button
                        onClick={() => isLoggedIn && handleVoteComment(comment.id, -1)}
                        disabled={!isLoggedIn || commentUserVotes[comment.id] === -1}
                        className={`w-6 h-6 rounded flex items-center justify-center text-[10px] transition ${
                          commentUserVotes[comment.id] === -1
                            ? 'bg-orange-600 text-white'
                            : 'bg-gray-100 text-gray-500 hover:bg-orange-200 disabled:opacity-50'
                        }`}
                      >
                        ▼
                      </button>
                    </div>

                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                        <span className="font-medium">{comment.author?.username}</span>
                        <span>•</span>
                        <span>
                          {new Date(comment.createdAt).toLocaleDateString('ru-RU', {
                            day: 'numeric',
                            month: 'short'
                          })}
                        </span>
                      </div>
                      <p className="text-gray-800 whitespace-pre-line">{comment.content}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                        <button
                          onClick={() => setReplyingTo(comment.id)}
                          className="hover:text-orange-600"
                        >
                          Ответить
                        </button>
                        {comment.authorId === parseInt(localStorage.getItem('userId') || '0') && (
                          <button
                            onClick={() => handleDeleteComment(comment.id)}
                            className="hover:text-red-600"
                          >
                            Удалить
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {comment.replies && comment.replies.length > 0 && (
                    <div className="ml-8 border-l border-gray-200 pl-4 mt-4 pt-2">
                      {comment.replies.map((reply) => (
                        <div
                          key={reply.id}
                          className="border-b border-gray-100 pb-3 last:border-0 last:pb-0"
                        >
                          <div className="flex gap-3">
                            <div className="flex flex-col items-center gap-1 mt-1">
                              <button
                                onClick={() => isLoggedIn && handleVoteComment(reply.id, 1)}
                                disabled={!isLoggedIn || commentUserVotes[reply.id] === 1}
                                className={`w-6 h-6 rounded flex items-center justify-center text-[10px] transition ${
                                  commentUserVotes[reply.id] === 1
                                    ? 'bg-orange-600 text-white'
                                    : 'bg-gray-100 text-gray-500 hover:bg-orange-200 disabled:opacity-50'
                                }`}
                              >
                                ▲
                              </button>
                              <div className="text-xs font-bold text-gray-800">{reply.score}</div>
                              <button
                                onClick={() => isLoggedIn && handleVoteComment(reply.id, -1)}
                                disabled={!isLoggedIn || commentUserVotes[reply.id] === -1}
                                className={`w-6 h-6 rounded flex items-center justify-center text-[10px] transition ${
                                  commentUserVotes[reply.id] === -1
                                    ? 'bg-orange-600 text-white'
                                    : 'bg-gray-100 text-gray-500 hover:bg-orange-200 disabled:opacity-50'
                                }`}
                              >
                                ▼
                              </button>
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                                <span className="font-medium">{reply.author?.username}</span>
                                <span>•</span>
                                <span>
                                  {new Date(reply.createdAt).toLocaleDateString('ru-RU', {
                                    day: 'numeric',
                                    month: 'short'
                                  })}
                                </span>
                              </div>
                              <p className="text-gray-800 whitespace-pre-line">{reply.content}</p>
                              <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                                {reply.authorId === parseInt(localStorage.getItem('userId') || '0') && (
                                  <button
                                    onClick={() => handleDeleteComment(reply.id)}
                                    className="hover:text-red-600"
                                  >
                                    Удалить
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {comments.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  Комментариев пока нет. Будьте первым!
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
