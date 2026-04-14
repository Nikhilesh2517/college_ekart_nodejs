const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { pool } = require('../config/database');
const { generateToken } = require('../config/auth');
const { sendVerificationEmail, sendPasswordResetEmail, emailEnabled } = require('../utils/emailService');

const register = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { fullName, email, password, university, course, studentId, yearOfStudy, phone } = req.body;
    
    // Check if user exists
    const [existing] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Generate verification token
    const verificationToken = emailEnabled ? crypto.randomBytes(32).toString('hex') : null;
    const isVerified = !emailEnabled;
    
    // Create user
    const [result] = await connection.query(
      `INSERT INTO users (full_name, email, password, university, course, student_id, year_of_study, phone, verification_token, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [fullName, email, hashedPassword, university, course, studentId, yearOfStudy, phone, verificationToken, isVerified]
    );
    
    if (emailEnabled) {
      await sendVerificationEmail(email, verificationToken);
    }
    
    // Generate JWT token
    const token = generateToken(result.insertId);
    
    const [newUser] = await connection.query(
      'SELECT id, full_name, email, university, course, is_verified FROM users WHERE id = ?',
      [result.insertId]
    );
    
    res.status(201).json({
      message: emailEnabled
        ? 'Registration successful. Please verify your email.'
        : 'Registration successful.',
      token,
      user: newUser[0],
      verificationRequired: emailEnabled
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  } finally {
    connection.release();
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const [users] = await pool.query(
      'SELECT id, full_name, email, password, is_verified, university, course, avatar, rating FROM users WHERE email = ?',
      [email]
    );
    
    if (users.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const user = users[0];
    const isValidPassword = await bcrypt.compare(password, user.password);
    
    if (!isValidPassword) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const token = generateToken(user.id);
    
    // Remove password from response
    delete user.password;
    
    res.json({
      message: 'Login successful',
      token,
      user
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};

const verifyEmail = async (req, res) => {
  try {
    const { token } = req.body;
    
    const [users] = await pool.query(
      'SELECT id FROM users WHERE verification_token = ? AND is_verified = FALSE',
      [token]
    );
    
    if (users.length === 0) {
      return res.status(400).json({ message: 'Invalid or expired verification token' });
    }
    
    await pool.query(
      'UPDATE users SET is_verified = TRUE, verification_token = NULL WHERE id = ?',
      [users[0].id]
    );
    
    res.json({ message: 'Email verified successfully' });
  } catch (error) {
    console.error('Verification error:', error);
    res.status(500).json({ message: 'Server error during verification' });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    
    const [users] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpiry = new Date(Date.now() + 3600000); // 1 hour
    
    await pool.query(
      'UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?',
      [resetToken, resetExpiry, users[0].id]
    );
    
    const emailResult = await sendPasswordResetEmail(email, resetToken);
    
    res.json({
      message: transporterMessage(emailResult),
      ...(process.env.NODE_ENV !== 'production' ? { resetToken } : {})
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    
    const [users] = await pool.query(
      'SELECT id FROM users WHERE reset_token = ? AND reset_token_expiry > NOW()',
      [token]
    );
    
    if (users.length === 0) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    
    await pool.query(
      'UPDATE users SET password = ?, reset_token = NULL, reset_token_expiry = NULL WHERE id = ?',
      [hashedPassword, users[0].id]
    );
    
    res.json({ message: 'Password reset successful' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getMe = async (req, res) => {
  res.json(req.user);
};

const transporterMessage = (emailResult) =>
  emailResult?.skipped
    ? 'Password reset link generated. Email delivery is disabled in this environment.'
    : 'Password reset email sent';

module.exports = {
  register,
  login,
  verifyEmail,
  forgotPassword,
  resetPassword,
  getMe
};
