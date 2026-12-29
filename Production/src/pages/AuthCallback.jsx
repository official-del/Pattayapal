import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { CONFIG } from '../utils/config';

export default function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    window.history.replaceState(null, '', window.location.pathname);

    if (!token) {
      navigate('/login?error=token', { replace: true });
      return;
    }

    (async () => {
      try {
        const { data } = await axios.get(`${CONFIG.API_BASE_URL}/api/auth/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const userInfo = { ...data, id: data._id };
        window.safeStorage.setItem('token', token);
        window.safeStorage.setItem('userToken', token);
        window.safeStorage.setItem('userInfo', JSON.stringify(userInfo));
        const dest = data.role?.toLowerCase() === 'admin' ? '/admin/dashboard' : `/profile/${data._id}`;
        window.location.replace(dest); // โหลดใหม่ให้ AuthContext อ่าน token
      } catch {
        navigate('/login?error=profile', { replace: true });
      }
    })();
  }, [navigate]);

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#050505', color: '#fff' }}>
      Signing you in...
    </div>
  );
}