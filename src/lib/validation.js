const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || '').trim());
}

export function getPasswordChecks(password = '') {
  return [
    { id: 'length', label: 'At least 8 characters', passed: password.length >= 8 },
    { id: 'uppercase', label: 'One uppercase letter (A–Z)', passed: /[A-Z]/.test(password) },
    { id: 'lowercase', label: 'One lowercase letter (a–z)', passed: /[a-z]/.test(password) },
    { id: 'number', label: 'One number (0–9)', passed: /[0-9]/.test(password) },
  ];
}

export function isPasswordStrong(password = '') {
  return getPasswordChecks(password).every((check) => check.passed);
}

export function validateLoginForm({ email, password }) {
  const errors = {};

  if (!email?.trim()) {
    errors.email = 'Email address is required.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  }

  return errors;
}

export function validateRegistrationForm({ fullName, email, password, confirmPassword }) {
  const errors = {};

  if (!fullName?.trim()) {
    errors.fullName = 'Full name is required.';
  } else if (fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  if (!email?.trim()) {
    errors.email = 'Email address is required.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (!isPasswordStrong(password)) {
    errors.password = 'Password must meet all requirements listed below.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function mapAuthError(error) {
  if (!error) return 'An unexpected authentication error occurred.';

  const message = String(error.message || error).toLowerCase();

  if (message.includes('invalid login credentials')) {
    return 'Incorrect email address or password. Please check your credentials and try again.';
  }
  if (message.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox (and spam folder) for the confirmation link.';
  }
  if (message.includes('user already registered') || message.includes('already been registered')) {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (message.includes('password should be at least')) {
    return 'Your password is too short. Please use at least 8 characters with mixed case and numbers.';
  }
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (message.includes('failed to fetch') || message.includes('network')) {
    return 'Unable to reach Supabase. Check your internet connection and VITE_SUPABASE_URL configuration.';
  }
  if (message.includes('invalid api key')) {
    return 'Your Supabase anon key appears invalid. Double-check VITE_SUPABASE_ANON_KEY in your .env file.';
  }

  return error.message || 'Authentication failed. Please try again.';
}

export function getInitials(name = '', email = '') {
  const source = name.trim() || email.split('@')[0] || 'U';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
