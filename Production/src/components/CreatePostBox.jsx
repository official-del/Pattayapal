import { toast } from 'react-hot-toast';
import { useState, useContext, useRef, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import { postsAPI } from '../utils/api';
import { FiImage, FiSend, FiX, FiVideo, FiPlay, FiUploadCloud } from 'react-icons/fi';
import { getFullUrl } from '../utils/mediaUtils';
import { motion, AnimatePresence } from 'framer-motion';
import PremiumLoader from './PremiumLoader';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

function CreatePostBox({ onPostCreated }) {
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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [content, setContent] = useState('');
  const [media, setMedia] = useState([]);
  const [mediaPreview, setMediaPreview] = useState([]); // [{ url, type: 'image'|'video', name }]
  const [selectedImage, setSelectedImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const textareaRef = useRef(null);

  if (!userInfo?.id && !userInfo?._id) return null;

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [content, isModalOpen]);

  const processFiles = (filesArray) => {
    if (filesArray.length + media.length > 5) {
      alert('อัปโหลดได้สูงสุด 5 ไฟล์เท่านั้น');
      return;
    }

    const oversized = filesArray.find(f => f.size > MAX_FILE_SIZE);
    if (oversized) {
      alert(`ไฟล์ "${oversized.name}" มีขนาดเกิน 50MB กรุณาเลือกไฟล์ที่เล็กกว่านี้`);
      return;
    }

    setMedia(prev => [...prev, ...filesArray]);
    const newPreviews = filesArray.map(file => ({
      url: URL.createObjectURL(file),
      type: file.type.startsWith('video/') ? 'video' : 'image',
      name: file.name,
    }));
    setMediaPreview(prev => [...prev, ...newPreviews]);
  };

  const handleMediaChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(Array.from(e.target.files));
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(Array.from(e.dataTransfer.files));
    }
  };

  const removeMedia = (index) => {
    if (typeof index === 'number') {
      setMedia(prev => prev.filter((_, i) => i !== index));
      setMediaPreview(prev => prev.filter((_, i) => i !== index));
    } else {
      setMedia([]);
      setMediaPreview([]);
    }
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handlePost = async () => {
    if (!content.trim() && media.length === 0) return;
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('content', content);
      formData.append('postType', userInfo?.profession === 'General' ? 'hiring' : 'looking_for_work');
      if (media && media.length > 0) {
        media.forEach(file => formData.append('media', file));
      }

      const newPost = await postsAPI.create(formData, currentToken);
      setContent('');
      removeMedia();
      setIsModalOpen(false);
      if (onPostCreated) onPostCreated(newPost);
    } catch (err) {
      console.error(err);
      if (err.response?.status === 401) {
        toast.error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
        setIsModalOpen(false);
      } else {
        toast.error(err.response?.data?.message || 'เกิดข้อผิดพลาดในการโพสต์ โปรดลองอีกครั้ง');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openModal = (type = 'text') => {
    setIsModalOpen(true);
    // User requested to not auto-open the file dialog for better UX.
    // They will drag & drop or click the buttons inside the modal manually.
  };

  return (
    <>
      {/* ─── TRIGGER BOX (แสดงบน Feed) ─── */}
      <div className="create-post-trigger" onClick={() => openModal('text')}>
        <div className="trigger-content glass">
          <div className="profile-pic-wrapper">
            <img 
              src={userInfo?.profileImage?.url ? (getFullUrl(userInfo.profileImage.url) + `?t=${profileUpdateTag}`) : 'https://via.placeholder.com/60'} 
              alt="Profile" 
              onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://via.placeholder.com/60'; }}
            />
          </div>
          <div className="trigger-input-fake">
            แนะนำตัวให้คอมมูนิตี้ หรือแชร์ไอเดียของคุณ...
          </div>
          <div className="trigger-actions">
            <button className="action-circle-btn media-btn" onClick={(e) => { e.stopPropagation(); openModal('image'); }} title="อัพโหลดรูปภาพ">
              <FiImage size={18} />
            </button>
            <button className="action-circle-btn video-btn" onClick={(e) => { e.stopPropagation(); openModal('video'); }} title="อัพโหลดวิดีโอสั้น">
              <FiVideo size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* ─── CREATE POST MODAL (แบบ Professional) ─── */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            className="post-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isSubmitting && setIsModalOpen(false)}
          >
            <motion.div
              className="post-modal-content"
              initial={{ scale: 0.97, y: 14, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.97, y: 14, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="post-modal-header">
                <h3>สร้างโพสต์ใหม่</h3>
                <button className="close-modal-btn" onClick={() => !isSubmitting && setIsModalOpen(false)} disabled={isSubmitting} aria-label="ปิดหน้าต่างสร้างโพสต์">
                  <FiX size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="post-modal-body">
                <div className="post-author-info">
                  <img src={userInfo?.profileImage?.url ? (getFullUrl(userInfo.profileImage.url) + `?t=${profileUpdateTag}`) : 'https://via.placeholder.com/60'} alt="Profile" />
                  <div className="post-author-text">
                    <span className="author-name">{userInfo?.name || 'User'}</span>
                    <span className="author-role">{userInfo?.profession || 'Member'}</span>
                  </div>
                </div>

                <textarea
                  ref={textareaRef}
                  className="post-textarea"
                  placeholder="คุณกำลังคิดอะไรอยู่? หรือมีผลงานอะไรอยากโชว์ไหม..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  disabled={isSubmitting}
                  autoFocus
                />

                {/* Drag & Drop Zone */}
                <div 
                  className={`drag-drop-zone ${isDragging ? 'dragging' : ''} ${mediaPreview.length > 0 ? 'has-media' : ''}`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  {mediaPreview.length === 0 ? (
                    <div className="empty-drop-zone">
                      <div className="empty-drop-head">
                        <span className="upload-icons">
                          <FiUploadCloud size={20} />
                        </span>
                        <p>เพิ่มรูปภาพหรือวิดีโอประกอบโพสต์</p>
                      </div>
                      <div className="upload-buttons">
                        <button onClick={() => imageInputRef.current.click()} type="button" className="photo-btn">
                          <FiImage size={15} />
                          <span>เลือกรูปภาพ</span>
                        </button>
                        <button onClick={() => videoInputRef.current.click()} type="button" className="video-btn">
                          <FiVideo size={15} />
                          <span>เลือกวิดีโอ</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="media-preview-grid">
                      {mediaPreview.map((preview, index) => (
                        <div key={index} className={`preview-item ${preview.type}`}>
                          {preview.type === 'video' ? (
                            <>
                              <video src={preview.url} muted playsInline onMouseEnter={e => e.target.play()} onMouseLeave={e => { e.target.pause(); e.target.currentTime = 0; }} />
                              <div className="video-badge"><FiPlay size={12} /> Video</div>
                            </>
                          ) : (
                            <img src={preview.url} alt="Preview" onClick={() => setSelectedImage(preview.url)} />
                          )}
                          <button className="remove-btn" onClick={(e) => { e.stopPropagation(); removeMedia(index); }} disabled={isSubmitting}>
                            <FiX size={14} />
                          </button>
                        </div>
                      ))}
                      {mediaPreview.length < 5 && (
                        <button className="add-more-media-btn" onClick={() => imageInputRef.current.click()} disabled={isSubmitting}>
                          <FiUploadCloud size={24} />
                          <span>เพิ่มรูป/วิดีโอ</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Hidden Inputs */}
                <input type="file" ref={imageInputRef} accept="image/*" style={{ display: 'none' }} onChange={handleMediaChange} multiple disabled={isSubmitting} />
                <input type="file" ref={videoInputRef} accept="video/*" style={{ display: 'none' }} onChange={handleMediaChange} multiple disabled={isSubmitting} />
              </div>

              {/* Modal Footer */}
              <div className="post-modal-footer">
                <div className="media-limits">
                  สูงสุด 5 ไฟล์ (ภาพ/วิดีโอ) ขนาดไม่เกิน 50MB
                </div>
                <button 
                  className={`submit-post-btn ${(!content.trim() && media.length === 0) ? 'disabled' : ''}`}
                  onClick={handlePost}
                  disabled={isSubmitting || (!content.trim() && media.length === 0)}
                >
                  {isSubmitting ? (
                    <>
                      <PremiumLoader bare size="tiny" />
                      <span>กำลังโพสต์...</span>
                    </>
                  ) : (
                    <>
                      <span>โพสต์</span>
                      <FiSend size={16} />
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Image Preview */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedImage(null)}
            className="fullscreen-modal"
            style={{ zIndex: 100000 }}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="modal-content"
              onClick={(e) => e.stopPropagation()}
            >
              <img src={selectedImage} alt="Full preview" />
              <button onClick={() => setSelectedImage(null)} className="modal-close-btn"><FiX /></button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        /* ── TRIGGER BOX (Compact Modern Pixel) ── */
        .create-post-trigger {
          width: 100%;
          margin-bottom: 0;
          cursor: pointer;
          position: relative;
          z-index: 10;
        }
        .trigger-content {
          display: flex;
          align-items: center;
          gap: 10px;
          background: var(--surface-1, #0a0a0a) !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
          padding: 8px 10px !important;
          border-radius: var(--pixel-radius, 8px) !important;
          border: 1px solid rgba(255, 255, 255, 0.12) !important;
          box-shadow: none !important;
          transition: border-color 0.16s var(--ease-out, cubic-bezier(0.16, 1, 0.3, 1)), background-color 0.16s var(--ease-out, cubic-bezier(0.16, 1, 0.3, 1));
        }
        .trigger-content:hover {
          background: #0f0f12 !important;
          border-color: rgba(255, 87, 51, 0.36) !important;
        }
        .profile-pic-wrapper {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          padding: 0;
          background: #141416;
          border: 1px solid rgba(255, 87, 51, 0.42);
          flex-shrink: 0;
          overflow: hidden;
        }
        .profile-pic-wrapper img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 7px;
          border: none;
          display: block;
        }
        .trigger-input-fake {
          flex: 1;
          min-width: 0;
          color: var(--text-muted, rgba(255, 255, 255, 0.58));
          font-size: clamp(0.78rem, 2.8vw, 0.875rem);
          font-weight: 500;
          padding: 7px 10px;
          background: rgba(255, 255, 255, 0.035);
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 6px;
          transition: color 0.16s var(--ease-out, ease), border-color 0.16s var(--ease-out, ease);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          cursor: text;
        }
        .trigger-content:hover .trigger-input-fake {
          color: rgba(255, 255, 255, 0.8);
          border-color: rgba(255, 255, 255, 0.12);
        }
        .trigger-actions {
          display: flex;
          gap: 6px;
          flex-shrink: 0;
        }
        .action-circle-btn {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: rgba(255, 255, 255, 0.72);
          cursor: pointer;
          transition: border-color 0.16s var(--ease-out, ease), background-color 0.16s var(--ease-out, ease), color 0.16s var(--ease-out, ease);
        }
        .action-circle-btn.media-btn:hover,
        .action-circle-btn.video-btn:hover {
          background: rgba(255, 87, 51, 0.12);
          color: var(--accent, #ff5733);
          border-color: rgba(255, 87, 51, 0.4);
        }

        /* ── MODAL OVERLAY ── */
        .post-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(4, 4, 6, 0.78);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 99999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }

        /* ── MODAL CONTENT (Compact Modern Pixel) ── */
        .post-modal-content {
          width: 100%;
          max-width: 520px;
          background: #0d0d10;
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 12px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
          display: flex;
          flex-direction: column;
          max-height: 86dvh;
          overflow: hidden;
          position: relative;
        }

        /* ── HEADER ── */
        .post-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 12px 16px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          position: relative;
          z-index: 2;
        }
        .post-modal-header h3 {
          margin: 0;
          font-family: var(--font-main);
          font-size: clamp(0.9375rem, 3.2vw, 1.05rem) !important;
          font-weight: 700;
          line-height: 1.3 !important;
          letter-spacing: 0;
          color: #ffffff;
        }
        .close-modal-btn {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: rgba(255, 255, 255, 0.75);
          width: 34px;
          height: 34px;
          flex-shrink: 0;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
        }
        .close-modal-btn:hover {
          background: rgba(239, 68, 68, 0.14);
          color: #ef4444;
          border-color: rgba(239, 68, 68, 0.35);
        }

        /* ── BODY ── */
        .post-modal-body {
          padding: 14px 16px;
          overflow-y: auto;
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-height: 0;
        }

        .post-author-info {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .post-author-info img {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          object-fit: cover;
          border: 1px solid rgba(255, 255, 255, 0.14);
          flex-shrink: 0;
        }
        .post-author-text {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 1px;
        }
        .post-author-info .author-name {
          display: block;
          font-weight: 600;
          color: #fff;
          font-size: clamp(0.84rem, 3vw, 0.9375rem);
          line-height: 1.25;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .post-author-info .author-role {
          display: block;
          font-size: clamp(0.7rem, 2.4vw, 0.75rem);
          color: var(--accent, #ff5733);
          font-weight: 600;
          line-height: 1.2;
        }

        /* ── TEXTAREA (Single Clean Focus Ring) ── */
        .post-textarea {
          width: 100%;
          min-height: 92px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 8px;
          padding: 10px 12px;
          color: #f3f4f6;
          font-size: clamp(0.84rem, 3vw, 0.9375rem);
          line-height: 1.55;
          resize: none;
          outline: none;
          font-family: inherit;
          transition: border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
        }
        .post-textarea:focus,
        .post-textarea:focus-visible {
          outline: none;
          border-color: rgba(255, 87, 51, 0.72);
          background: rgba(255, 255, 255, 0.045);
          box-shadow: 0 0 0 2px rgba(255, 87, 51, 0.16);
        }
        .post-textarea::placeholder {
          color: rgba(255, 255, 255, 0.48);
          font-weight: 400;
        }

        /* ── DRAG & DROP ZONE ── */
        .drag-drop-zone {
          width: 100%;
          border: 1px dashed rgba(255, 255, 255, 0.16);
          border-radius: 8px;
          transition: border-color 0.16s ease, background-color 0.16s ease;
          background: rgba(255, 255, 255, 0.02);
          overflow: hidden;
          position: relative;
        }
        .drag-drop-zone.dragging {
          border-color: var(--accent, #ff5733);
          background: rgba(255, 87, 51, 0.06);
        }
        .drag-drop-zone.has-media {
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: transparent;
        }

        .empty-drop-zone {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          padding: 12px;
          gap: 10px;
        }
        .empty-drop-head {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .upload-icons {
          width: 30px;
          height: 30px;
          border-radius: 6px;
          background: rgba(255, 87, 51, 0.12);
          border: 1px solid rgba(255, 87, 51, 0.25);
          color: var(--accent, #ff5733);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .empty-drop-zone p {
          margin: 0;
          color: var(--text-main, rgba(255, 255, 255, 0.85));
          font-size: clamp(0.75rem, 2.7vw, 0.84rem);
          font-weight: 500;
          line-height: 1.35;
        }
        .upload-buttons {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
          width: 100%;
        }
        .upload-buttons button {
          min-height: 38px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: #fff;
          padding: 7px 10px;
          border-radius: 8px;
          font-size: clamp(0.74rem, 2.6vw, 0.8125rem);
          cursor: pointer;
          font-weight: 600;
          transition: background-color 0.16s ease, border-color 0.16s ease;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          white-space: nowrap;
        }
        .upload-buttons button:hover {
          background: rgba(255, 255, 255, 0.1);
          border-color: rgba(255, 255, 255, 0.25);
        }
        .upload-buttons button.video-btn {
          background: rgba(255, 87, 51, 0.1);
          border-color: rgba(255, 87, 51, 0.3);
          color: #ff9d85;
        }
        .upload-buttons button.video-btn:hover {
          background: rgba(255, 87, 51, 0.18);
          border-color: rgba(255, 87, 51, 0.55);
          color: #fff;
        }

        /* ── PREVIEW GRID ── */
        .media-preview-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
          gap: 10px;
          padding: 12px;
        }
        .preview-item {
          position: relative;
          aspect-ratio: 1;
          border-radius: 8px;
          overflow: hidden;
          background: #000;
          border: 1px solid rgba(255, 255, 255, 0.12);
        }
        .preview-item img, .preview-item video {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .preview-item.video video {
          cursor: pointer;
        }
        .video-badge {
          position: absolute;
          bottom: 8px;
          left: 8px;
          background: rgba(0, 0, 0, 0.78);
          color: #fff;
          padding: 3px 8px;
          border-radius: 6px;
          font-size: 0.6875rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 4px;
          border: 1px solid rgba(255, 255, 255, 0.14);
        }
        .remove-btn {
          position: absolute;
          top: 6px;
          right: 6px;
          width: 24px;
          height: 24px;
          border-radius: 6px;
          background: rgba(0, 0, 0, 0.72);
          color: #fff;
          border: 1px solid rgba(255, 255, 255, 0.22);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background-color 0.16s ease, border-color 0.16s ease;
        }
        .remove-btn:hover {
          background: #ef4444;
          border-color: #f87171;
        }
        .add-more-media-btn {
          aspect-ratio: 1;
          border-radius: 8px;
          border: 1px dashed rgba(255, 255, 255, 0.16);
          background: rgba(255, 255, 255, 0.03);
          color: rgba(255, 255, 255, 0.65);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 6px;
          cursor: pointer;
          transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
        }
        .add-more-media-btn:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #fff;
          border-color: rgba(255, 255, 255, 0.3);
        }
        .add-more-media-btn span {
          font-size: 0.75rem;
          font-weight: 600;
        }

        /* ── FOOTER ── */
        .post-modal-footer {
          padding: 12px 16px 14px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .media-limits {
          font-size: clamp(0.6875rem, 2.4vw, 0.75rem);
          color: var(--text-muted, rgba(255, 255, 255, 0.56));
          display: flex;
          align-items: center;
          gap: 6px;
          line-height: 1.35;
        }
        .media-limits::before {
          content: 'i';
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 15px;
          height: 15px;
          flex-shrink: 0;
          border-radius: 4px;
          background: rgba(255, 255, 255, 0.1);
          font-size: 0.65rem;
          font-weight: 700;
        }

        .submit-post-btn {
          background: var(--accent, #ff5733);
          color: #fff;
          border: 2px solid #050505;
          padding: 0 20px;
          min-height: 40px;
          border-radius: 8px;
          font-size: clamp(0.8125rem, 2.8vw, 0.875rem);
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          box-shadow: 3px 3px 0 #050505;
          transition: transform 0.16s var(--ease-out, ease), box-shadow 0.16s var(--ease-out, ease), filter 0.16s var(--ease-out, ease);
        }
        .submit-post-btn:hover:not(.disabled) {
          transform: translate(-1px, -1px);
          box-shadow: 4px 4px 0 #050505;
          filter: brightness(1.06);
        }
        .submit-post-btn:active:not(.disabled) {
          transform: translate(1px, 1px);
          box-shadow: 2px 2px 0 #050505;
        }
        .submit-post-btn.disabled {
          background: rgba(255, 255, 255, 0.06);
          color: rgba(255, 255, 255, 0.52);
          border: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow: none;
          cursor: not-allowed;
        }

        /* ── FULLSCREEN PREVIEW ── */
        .fullscreen-modal {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.94);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10000;
          padding: 20px;
        }
        .modal-content {
          position: relative;
          max-width: 90vw;
          max-height: 90vh;
        }
        .modal-content img {
          max-width: 100%;
          max-height: 90vh;
          border-radius: 8px;
          object-fit: contain;
        }
        .modal-close-btn {
          position: absolute;
          top: -12px;
          right: -12px;
          background: var(--accent, #ff5733);
          color: white;
          border: 2px solid #050505;
          width: 34px;
          height: 34px;
          border-radius: 8px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* ── RESPONSIVE (300px+) ── */
        @media (pointer: coarse) {
          .action-circle-btn {
            width: 40px;
            height: 40px;
          }
          .upload-buttons button {
            min-height: 42px;
          }
        }

        @media (max-width: 480px) {
          .trigger-content {
            gap: 8px;
            padding: 8px !important;
          }
          .post-modal-overlay {
            padding: 0;
            align-items: flex-end;
          }
          .post-modal-content {
            width: 100%;
            max-width: 100%;
            border-left: none;
            border-right: none;
            border-bottom: none;
            border-radius: 14px 14px 0 0;
            max-height: 90dvh;
            padding-bottom: env(safe-area-inset-bottom, 0px);
          }
          .post-modal-header {
            padding: 12px 14px;
          }
          .post-modal-body {
            padding: 12px 14px;
            gap: 10px;
          }
          .empty-drop-zone {
            padding: 10px;
            gap: 8px;
          }
          .post-modal-footer {
            padding: 10px 14px 12px;
            flex-direction: column;
            gap: 8px;
            align-items: stretch;
            text-align: center;
          }
          .submit-post-btn {
            width: 100%;
            min-height: 42px;
          }
          .media-limits {
            justify-content: center;
          }
        }

        @media (max-width: 359px) {
          .trigger-content {
            gap: 6px;
            padding: 6px 8px !important;
          }
          .profile-pic-wrapper {
            width: 32px;
            height: 32px;
          }
          .action-circle-btn {
            width: 34px;
            height: 34px;
          }
          .post-modal-header,
          .post-modal-body {
            padding-inline: 12px;
          }
          .post-modal-footer {
            padding: 10px 12px 12px;
          }
          .upload-buttons {
            gap: 6px;
          }
          .upload-buttons button {
            padding: 6px 6px;
            gap: 4px;
          }
        }
      `}</style>
    </>
  );
}

export default CreatePostBox;
