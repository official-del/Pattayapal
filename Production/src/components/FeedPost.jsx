import { customConfirm } from '../utils/customConfirm';
import { toast } from 'react-hot-toast';
import { useState, useContext, useEffect, useRef, useCallback } from 'react';
import { AuthContext } from '../context/AuthContext';
import { postsAPI } from '../utils/api';
import { CONFIG } from '../utils/config';
import { FiCheck,  FiHeart, FiMessageSquare, FiMoreHorizontal, FiSend, FiClock, FiBriefcase, FiUserCheck, FiTrash2, FiActivity, FiShare2, FiZap, FiX, FiChevronLeft, FiChevronRight  } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { getFullUrl, isVideoUrl } from '../utils/mediaUtils';
import { motion, AnimatePresence } from 'framer-motion';
import HoverVideoPlayer from './HoverVideoPlayer';
import OptimizedImage from './OptimizedImage';
import React from 'react';
import { createPortal } from 'react-dom';
// โ”€โ”€ URL Auto-Linker Helper โ”€โ”€
import EmbeddedPost from './EmbeddedPost'; // Add import at the top

const URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;

function renderContentWithLinks(text) {
  if (!text) return null;
  const parts = text.split(URL_REGEX);
  return parts.map((part, i) => {
    if (URL_REGEX.test(part)) {
      URL_REGEX.lastIndex = 0; // Reset regex state
      const href = part.startsWith('http') ? part : `https://${part}`;
      // Detect internal links (same frontend hostname OR backend hostname)
      let isInternal = false;
      try {
        const url = new URL(href);
        const backendHost = new URL(CONFIG.API_BASE_URL).hostname;
        isInternal = url.hostname === window.location.hostname || url.hostname === backendHost;
      } catch {}
      
      if (isInternal) {
        try {
          const url = new URL(href);
          const internalPath = url.pathname + url.search + url.hash;
          
          // --- NEW: Detect Shared Post Links (frontend & backend OG proxy) ---
          // Match: /posts/:id  OR  /api/share/posts/:id
          const postIdMatch =
            internalPath.match(/^\/posts\/([a-f0-9]{24})/) ||
            internalPath.match(/^\/api\/share\/posts\/([a-f0-9]{24})/);
          if (postIdMatch) {
            const postId = postIdMatch[1];
            return <EmbeddedPost key={i} postId={postId} />;
          }
          // Also check if this is the Backend host (port 5000) with /api/share/posts/:id
          try {
            const parsedUrl = new URL(href);
            const backendMatch = parsedUrl.pathname.match(/^\/api\/share\/posts\/([a-f0-9]{24})/);
            if (backendMatch) {
              return <EmbeddedPost key={i} postId={backendMatch[1]} />;
            }
          } catch {}
          // --------------------------------------------------------------------

          return (
            <Link
              key={i}
              to={internalPath}
              style={{
                color: 'var(--accent)',
                textDecoration: 'underline',
                textDecorationColor: 'rgba(255,87,51,0.4)',
                textUnderlineOffset: '3px',
                fontWeight: '600',
                wordBreak: 'break-all',
                transition: '0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.textDecorationColor = 'var(--accent)'}
              onMouseLeave={e => e.currentTarget.style.textDecorationColor = 'rgba(255,87,51,0.4)'}
            >
              {part}
            </Link>
          );
        } catch {}
      }

      return (
        <a
          key={i}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            color: '#6366f1',
            textDecoration: 'underline',
            textDecorationColor: 'rgba(99,102,241,0.4)',
            textUnderlineOffset: '3px',
            fontWeight: '600',
            wordBreak: 'break-all',
            transition: '0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.textDecorationColor = '#6366f1'}
          onMouseLeave={e => e.currentTarget.style.textDecorationColor = 'rgba(99,102,241,0.4)'}
        >
          {part}
        </a>
      );
    }
    return part ? <React.Fragment key={i}>{part}</React.Fragment> : null;
  });
}

const FeedPost = React.memo(({ post, onPostDeleted, isCommentsOpen = false, onToggleComments }) => {
  const { user, token: contextToken, profileUpdateTag } = useContext(AuthContext);
  let currentToken = contextToken;
  let userInfo = user;
  if (!currentToken || !userInfo) {
    try {
      currentToken = currentToken || window.safeStorage.getItem('userToken') || window.safeStorage.getItem('token');
      userInfo = userInfo || JSON.parse(window.safeStorage.getItem('userInfo') || '{}');
    } catch (e) {
      if (!userInfo) userInfo = {};
    }
  }

  const [likesCount, setLikesCount] = useState(post.likes?.length || 0);
  const [isLiked, setIsLiked] = useState(userInfo?._id || userInfo?.id ? post.likes?.includes(userInfo._id || userInfo.id) : false);
  const [comments, setComments] = useState(post.comments || []);
  const [commentText, setCommentText] = useState('');

  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [expandedReplies, setExpandedReplies] = useState({});
  const [selectedImage, setSelectedImage] = useState(null);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [sliderIndex, setSliderIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content || '');
  const [postContent, setPostContent] = useState(post.content || '');

  const handleUpdatePost = async () => {
    if (!editContent.trim() || !currentToken) return;
    try {
      const updated = await postsAPI.update(post._id, editContent, currentToken);
      setPostContent(updated.content);
      setIsEditing(false);
      toast.success('แก้ไขโพสต์สำเร็จ', { style: { borderRadius: '10px', background: '#333', color: '#fff' } });
    } catch (err) { 
      toast.error('แก้ไขไม่สำเร็จ');
    }
  };


  const postAuthorId = (post.author?._id || (typeof post.author === 'string' ? post.author : post.author?.id))?.toString();
  const currentUserId = (userInfo?._id || userInfo?.id)?.toString();
  const isAuthor = Boolean(currentUserId && postAuthorId && postAuthorId === currentUserId);
  const isAdmin = userInfo?.role === 'admin';
  const canDelete = isAuthor || isAdmin;
  const displayAuthor = isAuthor ? userInfo : post.author;
  const isHiring = post.postType === 'hiring';
  const accentColor = isHiring ? '#3b82f6' : '#22c55e';

  useEffect(() => {
    if (!isCommentsOpen) {
      setReplyingTo(null);
      setReplyText('');
      setExpandedReplies({});
    }
  }, [isCommentsOpen]);

  const handleLike = async () => {
    if (!currentToken) return;
    try {
      const res = await postsAPI.like(post._id, currentToken);
      setLikesCount(res.likes.length);
      setIsLiked(res.isLiked);
    } catch (err) { console.error(err); }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !currentToken) return;
    try {
      const updatedComments = await postsAPI.comment(post._id, commentText, currentToken);
      setComments(updatedComments);
      setCommentText('');
    } catch (err) { console.error(err); }
  };

  const handleReply = async (e, commentId) => {
    e.preventDefault();
    if (!replyText.trim() || !currentToken) return;
    try {
      const updatedComments = await postsAPI.replyComment(post._id, commentId, replyText, currentToken);
      setComments(updatedComments);
      setReplyText('');
      setReplyingTo(null);
      setExpandedReplies(prev => ({ ...prev, [commentId]: true }));
    } catch (err) { console.error('Error replying:', err); }
  };

  const handleDeleteComment = async (commentId) => {
      if (!await customConfirm('คุณต้องการลบคอมเมนต์นี้ใช่หรือไม่?')) return;
    try {
      const updatedComments = await postsAPI.deleteComment(post._id, commentId, currentToken);
      setComments(updatedComments);
      } catch (err) { toast.error('ลบไม่สำเร็จ'); }
  };

  const handleDeletePost = async () => {
    if (!await customConfirm('คุณต้องการลบโพสต์นี้ใช่หรือไม่?')) return;
    try {
      await postsAPI.delete(post._id);
      toast.success('ลบโพสต์สำเร็จ');
      if (onPostDeleted) onPostDeleted(post._id);
    } catch (err) {
      console.error('Delete post error:', err);
      toast.error(err.response?.data?.message || 'ลบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const handleShare = async () => {
    // Backend OG proxy URL โ€” Facebook/Line bots fetch OG metadata here,
    // then real users are auto-redirected to the frontend post page.
    const shareUrl = `${CONFIG.API_BASE_URL}/api/share/posts/${post._id}`;

    // Build the quote text (content that pre-fills in Facebook's post text box)
    const quoteText = postContent
      ? postContent.substring(0, 280)  // Facebook quote limit is ~280 chars
      : post.sharedPackage?.title || '';

    // On mobile โ€” use native Web Share API (supports title + text + url)
    if (navigator.share) {
      try {
        await navigator.share({
          title: post.sharedPackage
          ? `แพ็กเกจบริการจาก ${post.author?.name || 'ฟรีแลนซ์'}`
          : `โพสต์จาก ${post.author?.name || 'ผู้ใช้'}`,
          text: quoteText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        // user cancelled โ€” fall through to Facebook dialog
      }
    }

    // On desktop โ€” open Facebook share dialog with quote parameter
    // The 'quote' param pre-fills the text box in Facebook's post composer
    const fbShareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(quoteText)}`;
    const popup = window.open(fbShareUrl, 'fb-share', 'width=600,height=500,resizable=yes,scrollbars=yes');

    // If popup was blocked, fallback to copying URL to clipboard
    if (!popup) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  // โ”€โ”€ Read More Logic โ”€โ”€
  const MAX_LINES = 4;
  const contentText = postContent || '';
  const textLines = contentText.split('\n');
  const isLongText = textLines.length > MAX_LINES || contentText.length > 250;
  const [isExpandedText, setIsExpandedText] = useState(false);

  let displayedContent = contentText;
  if (isLongText && !isExpandedText) {
    if (textLines.length > MAX_LINES) {
      displayedContent = textLines.slice(0, MAX_LINES).join('\n') + '...';
    } else {
      displayedContent = contentText.slice(0, 250) + '...';
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      className="feed-post-card"
    >
      {/* ๐€ Signal Category Beam */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '3px', background: 'var(--accent)', opacity: 0.9, borderRadius: '10px 10px 0 0' }} />

      {/* Operative Header */}
      <div className="feed-post-header">
        <div className="feed-post-author-block">
          <Link to={`/profile/${post.author?._id}`} className="feed-post-avatar-link">
            <OptimizedImage 
              src={displayAuthor?.profileImage?.url ? (getFullUrl(displayAuthor.profileImage.url) + (isAuthor ? `?t=${profileUpdateTag}` : '')) : 'https://via.placeholder.com/60'} 
              className="feed-post-avatar"
              alt="" 
            />
          </Link>
          <div className="feed-post-author-meta">
            <div className="feed-post-author-row">
              <Link className="feed-post-author-name" to={`/profile/${post.author?._id}`}>
                {post.author?.name || 'Unknown Operative'}
              </Link>
            </div>
            <div className="feed-post-timestamp">
              <FiClock size={12} /> {new Date(post.createdAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>
        </div>

        <div className="feed-post-header-actions">
          {isAuthor && (
            <motion.button 
              whileHover={{ scale: 1.05 }} 
              onClick={() => setIsEditing(true)} 
              className="feed-post-icon-btn"
              title="แก้ไขโพสต์"
            >
              <svg stroke='currentColor' fill='none' strokeWidth='2' viewBox='0 0 24 24' strokeLinecap='round' strokeLinejoin='round' height='15' width='15' xmlns='http://www.w3.org/2000/svg'><path d='M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7'></path><path d='M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'></path></svg>
            </motion.button>
          )}
          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleShare}
            className={`feed-post-icon-btn ${copied ? 'is-copied' : ''}`}
            title="แชร์โพสต์"
          >
            {copied ? <FiZap size={15} /> : <FiShare2 size={15} />}
            <AnimatePresence>
              {copied && (
                <motion.span
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="feed-post-copied-tag"
                >
                  COPIED!
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          {canDelete && (
            <motion.button 
              whileHover={{ scale: 1.05 }} 
              onClick={handleDeletePost} 
              className="feed-post-icon-btn is-danger"
              title="ลบโพสต์"
            >
              <FiTrash2 size={15} />
            </motion.button>
          )}
        </div>
      </div>

      {/* Intelligence Payload */}
      {isEditing ? (
        <div className="feed-post-edit-box">
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="feed-post-edit-textarea"
          />
          <div className="feed-post-edit-actions">
            <button
              onClick={() => {
                setIsEditing(false);
                setEditContent(postContent);
              }}
              className="feed-post-edit-cancel"
            >
              ยกเลิก
            </button>
            <button
              onClick={handleUpdatePost}
              className="feed-post-edit-save"
            >
              บันทึก
            </button>
          </div>
        </div>
      ) : (
        <div className={`feed-post-body ${post.sharedPackage ? 'has-package' : ''}`}>
          {renderContentWithLinks(displayedContent)}
          {isLongText && (
            <button 
              onClick={() => setIsExpandedText(!isExpandedText)}
              className="feed-post-readmore"
            >
              {isExpandedText ? 'แสดงน้อยลง' : 'อ่านเพิ่มเติม...'}
            </button>
          )}
        </div>
      )}

      {/* Package Card */}
      {post.sharedPackage?.title && (() => {
        const pkg = post.sharedPackage;
        const ownerId = pkg.ownerId || post.author?._id || post.author?.id;
        const profilePath = pkg.ownerUsername ? `/${pkg.ownerUsername}?tab=packages` : `/profile/${ownerId}?tab=packages`;
        return (
          <div className="feed-package-card">
            <div className="feed-package-strip" />
            <div className="feed-package-inner">
              <div className="feed-package-kicker-row">
                <FiZap size={12} style={{ color: 'var(--accent)' }} />
                <span className="feed-package-kicker">Service Package</span>
                {pkg.ownerName && (
                  <span className="feed-package-owner">by {pkg.ownerName}</span>
                )}
              </div>

              {pkg.coverImages && pkg.coverImages.length > 0 && (
                 <div className="feed-package-slider hide-scrollbar">
                    {pkg.coverImages.map((img, idx) => (
                       <div key={idx} className="feed-package-slide">
                          <img src={getFullUrl(img.url)} alt={`cover-${idx}`} />
                          {pkg.coverImages.length > 1 && (
                             <div className="feed-package-slide-count">
                                {idx + 1}/{pkg.coverImages.length}
                             </div>
                          )}
                       </div>
                    ))}
                 </div>
              )}

              <div className="feed-package-title-row">
                <h4 className="feed-package-title">{pkg.title}</h4>
                <div className="feed-package-price">
                  <span className="feed-package-coin">P</span>
                  <span className="feed-package-amount">{Number(pkg.price || 0).toLocaleString()}</span>
                  <span className="feed-package-unit">Coins</span>
                </div>
              </div>

              {pkg.deliveryTime && (
                <div className="feed-package-delivery">
                  <FiClock size={12} />
                  <span>{pkg.deliveryTime} วัน Delivery</span>
                </div>
              )}

              {pkg.description && (
                <p className="feed-package-desc">
                  {pkg.description}
                </p>
              )}

              {pkg.features?.length > 0 && (
                <div className="feed-package-features">
                  {pkg.features.slice(0, 4).map((f, i) => (
                    <span key={i} className="feed-package-feature">
                      <FiCheck size={11} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <span>{f}</span>
                    </span>
                  ))}
                  {pkg.features.length > 4 && <span className="feed-package-more">+{pkg.features.length - 4} more</span>}
                </div>
              )}

              <div className="feed-package-ctas">
                <Link to={profilePath} className="feed-package-btn-secondary">
                  <FiActivity size={13} />
                  ดูแพ็กเกจ
                </Link>
                <Link to={profilePath} className="feed-package-btn-primary">
                  <FiBriefcase size={13} />
                  จ้างงานเลย
                </Link>
              </div>
            </div>
          </div>
        );
      })()}

      {/* โ”€โ”€ Media Grid Collage โ”€โ”€ */}
      {post.media && post.media.length > 0 && (() => {
        const mediaItems = post.media;
        const total = mediaItems.length;

        const openLightbox = (idx) => {
          if (isVideoUrl(mediaItems[idx].url)) return; // videos play inline
          setLightboxIndex(idx);
          setSelectedImage(getFullUrl(mediaItems[idx].url));
        };

        const renderMedia = (idx, customStyle = {}) => {
          const m = mediaItems[idx];
          // โ… เน€ช็ค video จาก extension หรือ mimetype ที่ backend เน€ก็บไว้
          const mimeType = m.mimetype || m.type || m.mimeType || '';
          const isVideo = isVideoUrl(m.url) || mimeType.startsWith('video/');
          if (isVideo) {
             return (
               <div className="feed-media-video-wrap">
                 <HoverVideoPlayer src={getFullUrl(m.url)} style={{ width: '100%', height: 'auto', maxHeight: 'min(48vh, 400px)', objectFit: 'contain', ...customStyle }} />
               </div>
             );
          }
          return (
             <OptimizedImage
               src={getFullUrl(m.url)}
               onClick={() => openLightbox(idx)}
               style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'zoom-in', display: 'block', ...customStyle }}
               alt="Post media"
             />
          );
        };

        if (total === 1) {
          const m0 = mediaItems[0];
          const mimeType0 = m0.mimetype || m0.type || m0.mimeType || '';
          const isVideo0 = isVideoUrl(m0.url) || mimeType0.startsWith('video/');
          if (isVideo0) {
            return (
              <div className="feed-media-grid feed-media-single-video">
                {renderMedia(0, { width: '100%', height: 'auto', maxHeight: 'min(48vh, 400px)', objectFit: 'contain' })}
              </div>
            );
          }
          return (
            <div className="feed-media-grid feed-media-single-img">
               {renderMedia(0, { maxHeight: 'min(48vh, 420px)', height: 'auto', width: '100%', objectFit: 'contain' })}
            </div>
          );
        }

        if (total === 2) {
          const hasVideo2 = mediaItems.slice(0, 2).some(m => isVideoUrl(m.url) || (m.mimetype || m.type || '').startsWith('video/'));
          if (hasVideo2) {
            return (
              <div className="feed-media-grid feed-media-video-stack">
                {renderMedia(0)}
                {renderMedia(1)}
              </div>
            );
          }
          return (
            <div className="feed-media-grid feed-media-two">
               {renderMedia(0)}
               {renderMedia(1)}
            </div>
          );
        }

        if (total === 3) {
          return (
            <div className="feed-media-grid feed-media-three">
               <div style={{ gridRow: 'span 2' }}>{renderMedia(0)}</div>
               <div>{renderMedia(1)}</div>
               <div>{renderMedia(2)}</div>
            </div>
          );
        }

        // 4 or more
        return (
            <div className="feed-media-grid feed-media-four">
               <div style={{ gridRow: 'span 3' }}>{renderMedia(0)}</div>
               <div>{renderMedia(1)}</div>
               <div>{renderMedia(2)}</div>
               <div className="feed-media-more-cell" onClick={() => total > 4 ? openLightbox(3) : null}>
                 {renderMedia(3)}
                 {total > 4 && (
                   <div className="feed-media-more-overlay" onClick={() => openLightbox(3)}>
                     +{total - 3}
                   </div>
                 )}
               </div>
            </div>
        );
      })()}


      <div className="feed-post-actions">
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={handleLike}
          className={`feed-post-action ${isLiked ? 'is-active' : ''}`}
        >
          <FiHeart fill={isLiked ? 'var(--accent)' : 'none'} size={16} />
          <span className="feed-post-action-count">{likesCount} <span className="feed-post-action-label">Like</span></span>
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => onToggleComments?.(post._id)}
          className={`feed-post-action ${isCommentsOpen ? 'is-active' : ''}`}
        >
          <FiMessageSquare size={16} />
          <span className="feed-post-action-count">{comments.length} <span className="feed-post-action-label">Comment</span></span>
        </motion.button>

      </div>

      {/* ๐งฌ Responses Feed Sub-System */}
      <AnimatePresence>
        {isCommentsOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="feed-comments-panel"
          >
            <div className="feed-comments-inner">
              <div className="feed-comments-list">
                {comments.map((c, i) => {
                  const uId = userInfo?._id || userInfo?.id;
                  const isCommentOwner = c.user?._id === uId || c.user === uId;
                  const canDelete = isCommentOwner || isAuthor;

                  const toggleReplies = (cId) => setExpandedReplies(prev => ({ ...prev, [cId]: !prev[cId] }));

                  return (
                    <motion.div layout key={c._id || i} className="feed-comment-thread">
                      <div className="feed-comment-row">
                        <div className="feed-comment-avatar">
                          <img src={c.user?.profileImage?.url ? getFullUrl(c.user.profileImage.url) : 'https://via.placeholder.com/40'} alt="" />
                        </div>
                        <div className="feed-comment-bubble">
                          <div className="feed-comment-head">
                            <span>@{c.user?.name?.toUpperCase() || 'ANON USER'}</span>
                            {canDelete && <button className="feed-comment-delete" onClick={() => handleDeleteComment(c._id)}><FiTrash2 style={{ width: '14px', height: '14px' }} /></button>}
                          </div>
                          <div className="feed-comment-text">{c.text}</div>

                          {/* Reply Actions */}
                          <div className="feed-comment-reply-actions">
                            <button onClick={() => setReplyingTo(replyingTo === c._id ? null : c._id)} className="feed-reply-trigger">
                              ตอบกลับ
                            </button>
                            {c.replies?.length > 0 && (
                              <button onClick={() => toggleReplies(c._id)} className="feed-reply-toggle">
                                {expandedReplies[c._id] ? 'ซ่อน' : `ดู ${c.replies.length} คำตอบ`}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Reply Input Box */}
                      <AnimatePresence>
                        {replyingTo === c._id && (
                          <motion.div 
                            initial={{ opacity: 0, y: -4, height: 0 }} 
                            animate={{ opacity: 1, y: 0, height: 'auto' }} 
                            exit={{ opacity: 0, y: -4, height: 0 }} 
                            className="feed-reply-form-wrap"
                          >
                            <form 
                              onSubmit={(e) => handleReply(e, c._id)} 
                              className="feed-reply-form"
                            >
                              <input 
                                value={replyText} 
                                onChange={e => setReplyText(e.target.value)} 
                                placeholder="ตอบกลับคอมเมนต์นี้..." 
                                autoFocus
                                className="feed-reply-input"
                              />
                              <button 
                                type="button"
                                onClick={() => setReplyingTo(null)}
                                className="feed-reply-cancel"
                              >
                                ยกเลิก
                              </button>
                              <button 
                                type="submit" 
                                disabled={!replyText.trim()} 
                                className={`feed-reply-submit ${replyText.trim() ? 'is-ready' : ''}`}
                              >
                                ส่ง
                              </button>
                            </form>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Render Replies */}
                      <AnimatePresence>
                        {expandedReplies[c._id] && c.replies?.length > 0 && (
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="feed-replies-list">
                            {c.replies.map((reply, rIdx) => (
                              <div key={reply._id || rIdx} className="feed-reply-row">
                                <div className="feed-reply-avatar">
                                  <img src={reply.user?.profileImage?.url ? getFullUrl(reply.user.profileImage.url) : 'https://via.placeholder.com/30'} alt="" />
                                </div>
                                <div className="feed-reply-bubble">
                                  <span className="feed-reply-author">@{reply.user?.name?.toUpperCase() || 'ANON USER'}</span>
                                  <div className="feed-reply-text">{reply.text}</div>
                                </div>
                              </div>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )
                })}
              </div>

              {/* Add Response Form */}
              {currentToken && (
                <form onSubmit={handleComment} className="feed-comment-composer">
                  <div className="feed-comment-composer-avatar">
                    <img src={userInfo?.profileImage?.url ? (getFullUrl(userInfo.profileImage.url) + `?t=${profileUpdateTag}`) : 'https://via.placeholder.com/45'} alt="" />
                  </div>
                  <div className="feed-comment-input-shell">
                    <input
                      value={commentText} onChange={(e) => setCommentText(e.target.value)}
                      placeholder="เขียนความคิดเห็นของคุณ..."
                    />
                    <motion.button whileTap={{ scale: 0.9 }} type="submit" disabled={!commentText.trim()}>
                      <FiSend size={16} />
                    </motion.button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ๐–ผ๏ธ Fullscreen Image Lightbox */}
      {selectedImage && createPortal(
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedImage(null)}
            onKeyDown={(e) => {
              const images = post.media?.filter(m => !isVideoUrl(m.url)) || [];
              if (e.key === 'ArrowRight') { const next = (lightboxIndex + 1) % images.length; setLightboxIndex(next); setSelectedImage(getFullUrl(images[next].url)); }
              if (e.key === 'ArrowLeft') { const prev = (lightboxIndex - 1 + images.length) % images.length; setLightboxIndex(prev); setSelectedImage(getFullUrl(images[prev].url)); }
              if (e.key === 'Escape') setSelectedImage(null);
            }}
            tabIndex={0}
            style={{
              position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
              background: 'rgba(0,0,0,0.96)', zIndex: 99999, display: 'flex',
              alignItems: 'center', justifyContent: 'center', padding: '20px',
              cursor: 'zoom-out', backdropFilter: 'blur(12px)',
              outline: 'none'
            }}
          >
            {/* Close */}
            <button
              onClick={() => setSelectedImage(null)}
              style={{
                position: 'fixed', top: '20px', right: '24px',
                background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)',
                color: '#fff', borderRadius: '50%', width: '42px', height: '42px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', zIndex: 100000, backdropFilter: 'blur(6px)'
              }}
            >
              <FiX size={20} />
            </button>

            {/* Image */}
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              key={lightboxIndex}
              style={{ position: 'relative', maxWidth: '95%', maxHeight: '95%' }}
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={selectedImage}
                alt="Full preview"
                style={{ maxWidth: '100%', maxHeight: '90vh', borderRadius: '15px', display: 'block', border: '1px solid rgba(255,255,255,0.1)', userSelect: 'none' }}
              />
            </motion.div>

            {/* Prev/Next arrows โ€” only when > 1 image */}
            {(() => {
              const images = post.media?.filter(m => !isVideoUrl(m.url)) || [];
              if (images.length <= 1) return null;
              const goPrev = (e) => { e.stopPropagation(); const prev = (lightboxIndex - 1 + images.length) % images.length; setLightboxIndex(prev); setSelectedImage(getFullUrl(images[prev].url)); };
              const goNext = (e) => { e.stopPropagation(); const next = (lightboxIndex + 1) % images.length; setLightboxIndex(next); setSelectedImage(getFullUrl(images[next].url)); };
              return (
                <>
                  <button onClick={goPrev} style={{ position: 'fixed', left: '16px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', borderRadius: '50%', width: '48px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 100000, backdropFilter: 'blur(6px)' }}>
                    <FiChevronLeft size={24} />
                  </button>
                  <button onClick={goNext} style={{ position: 'fixed', right: '16px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', borderRadius: '50%', width: '48px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 100000, backdropFilter: 'blur(6px)' }}>
                    <FiChevronRight size={24} />
                  </button>
                  {/* Counter */}
                  <div style={{ position: 'fixed', bottom: '24px', left: '50%', transform: 'translateX(-50%)', background: 'rgba(0,0,0,0.7)', color: '#fff', fontFamily: "'Inter', sans-serif", fontVariantNumeric: 'tabular-nums', fontSize: '13px', fontWeight: '800', padding: '6px 18px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.15)', zIndex: 100000, backdropFilter: 'blur(6px)' }}>
                    {lightboxIndex + 1} / {images.length}
                  </div>
                </>
              );
            })()}
          </motion.div>
        </AnimatePresence>,
        document.body
      )}

    </motion.div>
  );
});

export default FeedPost;
