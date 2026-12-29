import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { sendVerificationEmail } from '../utils/sendEmail.js';

const normalizeName = (value) => String(value || '').replace(/\s+/g, ' ').trim();
const normalizeEmail = (value) => String(value || '').trim().toLowerCase();
const duplicateMessage = (field) => field === 'nameKey'
  ? 'This user name is already in use.'
  : 'This email address is already in use.';

const signUserToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    { id: user._id, role: user.role, tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );
};

export const register = async (req, res) => {
  try {
    const { name, email, password, profession, phone } = req.body;
    const normalizedName = normalizeName(name);
    const normalizedEmail = normalizeEmail(email);
    const nameKey = normalizedName.toLowerCase();

    if (!normalizedName || !normalizedEmail || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    const [emailUser, nameUser] = await Promise.all([
      User.findOne({ email: normalizedEmail }).collation({ locale: 'en', strength: 2 }),
      User.findOne({
        $or: [
          { nameKey },
          { name: normalizedName },
        ],
      }).collation({ locale: 'en', strength: 2 }),
    ]);

    if (nameUser && (!emailUser || String(nameUser._id) !== String(emailUser._id))) {
      return res.status(409).json({ message: duplicateMessage('nameKey') });
    }

    let user = emailUser;
    if (user) {
      // บัญชีที่ยืนยันแล้ว หรือเป็นบัญชี LINE ห้ามเขียนทับ
      if (user.isEmailVerified || user.lineId) {
        return res.status(409).json({ message: duplicateMessage('email') });
      }

      // User exists but is not verified: Update info and resend email
      const verificationToken = crypto.randomBytes(32).toString('hex');
      user.name = normalizedName;
      user.nameKey = nameKey;
      user.email = normalizedEmail;
      user.password = password;
      user.profession = profession || 'General';
      user.phone = phone || '';
      user.verificationToken = verificationToken;
      user.verificationTokenExpires = Date.now() + 24 * 60 * 60 * 1000;

      await user.save();
      await sendVerificationEmail(user.email, verificationToken, req);

      return res.status(200).json({
        message: 'This email was previously registered but not verified. A new verification link has been sent to your inbox.',
      });
    }

    // Create verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationTokenExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

    // Create new user
    user = new User({
      name: normalizedName,
      nameKey,
      email: normalizedEmail,
      password,
      role: 'user',
      profession: profession || 'General',
      phone: phone || '',
      isEmailVerified: false,
      verificationToken,
      verificationTokenExpires,
    });

    await user.save();

    // Send verification email
    const emailResult = await sendVerificationEmail(user.email, verificationToken, req);
    if (!emailResult.success) {
      console.error('[Register] Email send failed:', emailResult.error);
    }

    res.status(201).json({
      message: 'Registration successful! Please check your email to verify your account.',
    });
  } catch (error) {
    if (error?.code === 11000) {
      const field = Object.keys(error.keyPattern || error.keyValue || {})[0];
      return res.status(409).json({ message: duplicateMessage(field) });
    }
    res.status(500).json({ message: error.message });
  }
};

export const login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }

    // Check for user
    const user = await User.findOne({ email }).collation({ locale: 'en', strength: 2 });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check email verification
    if (!user.isEmailVerified) {
      return res.status(401).json({ message: 'Please verify your email before logging in. Check your inbox.' });
    }

    const token = signUserToken(user);

    res.status(200).json({
      token,
      // 💡 จุดสำคัญ: ตอน Login สำเร็จ ต้องส่งรูปกลับไปด้วย
      user: {
        id: user._id,
        _id: user._id, // เพิ่ม _id ให้ชัวร์ว่าหน้าบ้านดึงไปใช้ได้
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        profession: user.profession,
        profileImage: user.profileImage,
        totalViews: user.totalViews,
        totalEarnings: user.totalEarnings,
        coinBalance: user.coinBalance || 0,
        points: user.points,
        gas: user.gas || 0,
        gasBalance: user.gas || 0,
        claimedQuests: user.claimedQuests,
        canCreateQuest: user.canCreateQuest,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProfile = async (req, res) => {
  try {
    // 💡 .select('-password') ไม่ให้ส่งรหัสผ่านกลับไปหน้าบ้าน
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Calculate worksCount dynamically
    const Work = (await import('../models/Work.js')).default;
    const worksCount = await Work.countDocuments({ createdBy: user._id });

    const userObj = user.toObject();
    userObj.worksCount = worksCount;

    res.status(200).json(userObj);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;

    const user = await User.findOne({
      verificationToken: token,
      verificationTokenExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired verification token.' });
    }

    user.isEmailVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;
    await user.save();

    res.status(200).json({ message: 'Email verified successfully. You can now log in.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ==========================================
// 🔧 SOCIAL LOGIN HELPERS
// ==========================================
const siteUrl = () => (process.env.PUBLIC_SITE_URL || 'http://localhost:5173').replace(/\/+$/, '');
const apiUrl = (req) => (process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
const getCookie = (req, key) => {
  const part = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${key}=`));
  return part ? part.slice(key.length + 1) : null;
};

// ==========================================
// 🔐 FACEBOOK LOGIN
// ==========================================
const FB_API = 'https://graph.facebook.com/v19.0';

export const facebookStart = (req, res) => {
  if (!process.env.FACEBOOK_APP_ID) {
    return res.redirect(`${siteUrl()}/login?error=config`);
  }
  const state = crypto.randomBytes(16).toString('hex');
  res.cookie('fb_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure,
    maxAge: 10 * 60 * 1000,
  });
  const params = new URLSearchParams({
    client_id: process.env.FACEBOOK_APP_ID,
    redirect_uri: `${apiUrl(req)}/api/auth/facebook/callback`,
    state,
    scope: 'public_profile,email',
    response_type: 'code',
  });
  res.redirect(`https://www.facebook.com/v19.0/dialog/oauth?${params}`);
};

export const facebookCallback = async (req, res) => {
  try {
    const { code, state } = req.query;
    const cookieState = getCookie(req, 'fb_state');
    if (!code || !state || state !== cookieState) {
      return res.redirect(`${siteUrl()}/login?error=state`);
    }
    res.clearCookie('fb_state');

    const tokenParams = new URLSearchParams({
      client_id: process.env.FACEBOOK_APP_ID,
      client_secret: process.env.FACEBOOK_APP_SECRET,
      redirect_uri: `${apiUrl(req)}/api/auth/facebook/callback`,
      code,
    });
    const tokenRes = await fetch(`${FB_API}/oauth/access_token?${tokenParams}`);
    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return res.redirect(`${siteUrl()}/login?error=token`);
    }

    const profRes = await fetch(
      `${FB_API}/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(tokenData.access_token)}`
    );
    const fb = await profRes.json();
    if (!fb.id) {
      return res.redirect(`${siteUrl()}/login?error=profile`);
    }

    let user = await User.findOne({ facebookId: fb.id });

    if (!user) {
      const email = fb.email ? normalizeEmail(fb.email) : undefined;
      const existing = email ? await User.findOne({ email }) : null;

      if (existing && existing.isEmailVerified) {
        existing.facebookId = fb.id; // ผูกเฉพาะบัญชีที่ยืนยันอีเมลแล้ว
        user = await existing.save();
      } else if (existing) {
        return res.redirect(`${siteUrl()}/login?error=email_unverified`);
      } else {
        const baseName = normalizeName(fb.name) || 'Facebook User';
        let name = baseName;
        if (await User.findOne({ nameKey: name.toLowerCase() })) {
          name = `${baseName} ${String(fb.id).slice(-4)}`;
        }
        user = await User.create({
          name,
          nameKey: name.toLowerCase(),
          email,
          facebookId: fb.id,
          authProvider: 'facebook',
          isEmailVerified: !!email,
          profileImage: { url: fb.picture?.data?.url || '', publicId: '' },
        });
      }
    }

    const token = signUserToken(user);
    res.redirect(`${siteUrl()}/auth/callback#token=${token}`);
  } catch (err) {
    console.error('[facebookCallback]', err);
    res.redirect(`${siteUrl()}/login?error=server`);
  }
};

// ==========================================
// 💚 LINE LOGIN
// ==========================================
export const lineStart = (req, res) => {
  if (!process.env.LINE_CHANNEL_ID || !process.env.LINE_CHANNEL_SECRET) {
    return res.redirect(`${siteUrl()}/login?error=line_config`);
  }
  const state = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(16).toString('hex');
  const verifier = crypto.randomBytes(32).toString('hex');

  res.cookie('line_oauth', `${state}.${nonce}.${verifier}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.LINE_CHANNEL_ID,
    redirect_uri: `${apiUrl(req)}/api/auth/line/callback`,
    state,
    nonce,
    scope: process.env.LINE_SCOPE || 'profile openid',
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
  res.redirect(`https://access.line.me/oauth2/v2.1/authorize?${params}`);
};

export const lineCallback = async (req, res) => {
  const fail = (reason) => res.redirect(`${siteUrl()}/login?error=${reason}`);

  try {
    const { code, state } = req.query;
    const [savedState, nonce, verifier] = (getCookie(req, 'line_oauth') || '').split('.');
    res.clearCookie('line_oauth');

    if (!state || state !== savedState) return fail('state');
    if (!code) return fail('line_failed'); // เช่น ผู้ใช้กดยกเลิก

    const tokenRes = await fetch('https://api.line.me/oauth2/v2.1/token', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${apiUrl(req)}/api/auth/line/callback`,
        client_id: process.env.LINE_CHANNEL_ID,
        client_secret: process.env.LINE_CHANNEL_SECRET,
        code_verifier: verifier,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenData.id_token) return fail('line_failed');

    const verifyRes = await fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      body: new URLSearchParams({
        id_token: tokenData.id_token,
        client_id: process.env.LINE_CHANNEL_ID,
        nonce,
      }),
    });
    const line = await verifyRes.json();
    if (!verifyRes.ok || !line.sub) return fail('profile');

    let user = await User.findOne({ lineId: line.sub });

    if (!user) {
      const email = line.email ? normalizeEmail(line.email) : undefined;
      // ไม่ผูกกับบัญชีเดิมอัตโนมัติ
      if (email && await User.exists({ email })) return fail('email_exists');

      let name = normalizeName(line.name) || 'LINE User';
      if (await User.exists({ nameKey: name.toLowerCase() })) {
        name = `${name} ${line.sub.slice(-4)}`;
      }

      user = await User.create({
        name,
        email,
        lineId: line.sub,
        authProvider: 'line',
        profileImage: { url: line.picture || '', publicId: '' },
      });
    }

    res.redirect(`${siteUrl()}/auth/callback#token=${signUserToken(user)}`);
  } catch (err) {
    console.error('[lineCallback]', err);
    fail('server');
  }
};