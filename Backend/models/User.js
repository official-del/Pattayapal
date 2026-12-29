import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  nameKey: { type: String, unique: true, sparse: true, select: false },
  username: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  password: { type: String },
  role: { type: String, enum: ['user', 'client', 'freelancer', 'admin'], default: 'user' },

  // 🔐 Social login
authProvider: { type: String, enum: ['local', 'facebook', 'line'], default: 'local' },
facebookId: { type: String, unique: true, sparse: true },
lineId: { type: String, unique: true, sparse: true },

  // ✉️ Email Verification
  isEmailVerified: { type: Boolean, default: false },
  verificationToken: { type: String },
  verificationTokenExpires: { type: Date },

  // ✅ ระบบ Role & Community
  profession: {
    type: String,
    enum: [
      'Photographer', 'Editor', 'Videographer', 'Director',
      'Production Design', 'Creative Content', 'Film Production',
      'Post Production', 'Digital Artist', 'General',
      'AI Operations', 'AI Artist', 'AI Animator', 'AI Sound Designer',
      'AI 3D Artist', 'AI Director', 'AI Producer',
      'KOL', 'Influencer', 'Content Creator', 'Tutor'
    ],
    default: 'General'
  },
  isAvailableForHire: { type: Boolean, default: true },

  profileImage: {
    url: { type: String, default: '' },
    publicId: { type: String, default: '' }
  },
  coverImage: {
    url: { type: String, default: '' },
    publicId: { type: String, default: '' }
  },
  isOnline: { type: Boolean, default: false },
  lastSeen: { type: Date, default: Date.now },
  bio: { type: String, default: '', maxlength: 300 },

  friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  friendRequests: [
    {
      from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
      createdAt: { type: Date, default: Date.now }
    }
  ],

  serviceTags: [{ type: String }],
  servicePackages: [
    {
      title: { type: String, required: true },
      price: { type: Number, required: true },
      description: { type: String },
      features: [{ type: String }],
      deliveryTime: { type: Number },
      coverImages: [{
        url: { type: String, required: true },
        publicId: { type: String, required: true }
      }],
      createdAt: { type: Date, default: Date.now }
    }
  ],

  claimedQuests: [
    {
      questId: { type: String, required: true },
      claimedAt: { type: Date, default: Date.now }
    }
  ],
  activeQuests: [
    {
      questId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quest' },
      acceptedAt: { type: Date, default: Date.now },
      deadline: { type: Date }
    }
  ],
  lastLoginDate: { type: Date },
  canCreateQuest: { type: Boolean, default: false },

  gas: { type: Number, default: 100, min: 0, max: 100 },
  lastGasRefill: { type: Date, default: Date.now },

  points: { type: Number, default: 0 },
  rank: {
    type: String,
    enum: ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Conqueror'],
    default: 'Bronze'
  },
  totalEarnings: { type: Number, default: 0 },
  totalViews: { type: Number, default: 0 },
  activeFrame: { type: String, default: 'none' },

  coinBalance: { type: Number, default: 0 },
  bankAccount: {
    bankName: { type: String, default: '' },
    accountName: { type: String, default: '' },
    accountNumber: { type: String, default: '' }
  },

  phone: { type: String, default: '' },
  address: { type: String, default: '' },
  birthday: { type: Date },
  website: { type: String, default: '' },
  gender: { type: String, enum: ['Male', 'Female', 'Other', 'None'], default: 'None' },

  experience: [
    {
      company: { type: String },
      role: { type: String },
      duration: { type: String },
      description: { type: String }
    }
  ],
  skills: [
    {
      name: { type: String },
      category: { type: String, default: 'General' },
      level: { type: Number, default: 0, min: 0, max: 100 }
    }
  ],

  tokenVersion: { type: Number, default: 0 },

  // 📅 Availability Calendar (ประกาศครั้งเดียว) เก็บเป็น "YYYY-MM-DD"
  busyDates: [{ type: String }]

}, { timestamps: true });

userSchema.pre('validate', function (next) {
  if (this.authProvider === 'local' && (!this.email || !this.password)) {
    return next(new Error('Email and password are required.'));
  }
  if (this.isNew || this.isModified('name')) {
    this.name = String(this.name || '').replace(/\s+/g, ' ').trim();
    this.nameKey = this.name.toLowerCase();
  }
  if (this.email && (this.isNew || this.isModified('email'))) {
    this.email = String(this.email).trim().toLowerCase();
  }
  if (!this.email) this.email = undefined; // กันเก็บสตริงว่างที่ชน unique
  if (this.username && (this.isNew || this.isModified('username'))) {
    this.username = String(this.username).trim().toLowerCase();
  }
  next();
});

userSchema.pre('save', async function (next) {
  if (this.isModified('password') && this.password) {
    this.password = await bcrypt.hash(this.password, 10);
    if (!this.isNew) {
      this.tokenVersion = (this.tokenVersion || 0) + 1;
    }
  }
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);
export default User;