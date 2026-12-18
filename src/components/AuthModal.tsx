import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { auth } from '../lib/firebase';
import { ADMIN_PHONE_LOCAL, formatMoney, SUPPORT_EMAIL, SUPPORT_PHONE } from '../lib/i18n';
import type { CurrencyCode, MarketplaceUser, Order, SellerNotification } from '../types/marketplace';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  user: MarketplaceUser | null;
  authToken: string | null;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onAuthSuccess: (token: string, user: MarketplaceUser) => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

export function AuthModal({
  open,
  onClose,
  user,
  authToken,
  currency,
  rates,
  onAuthSuccess,
  onLogout,
  onNotify,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'track'>(user ? 'track' : 'login');
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Admin password setup / update state
  const [showAdminPassSetup, setShowAdminPassSetup] = useState(false);
  const [adminSetupEmail, setAdminSetupEmail] = useState(SUPPORT_EMAIL);
  const [adminProofSecret, setAdminProofSecret] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [showAdminNewPassword, setShowAdminNewPassword] = useState(false);
  const [adminSetupBusy, setAdminSetupBusy] = useState(false);
  const [adminSetupError, setAdminSetupError] = useState('');

  // Signed-in change password state
  const [currentAccountPass, setCurrentAccountPass] = useState('');
  const [newAccountPass, setNewAccountPass] = useState('');
  const [confirmAccountPass, setConfirmAccountPass] = useState('');
  const [changePassBusy, setChangePassBusy] = useState(false);
  const [changePassMsg, setChangePassMsg] = useState('');

  // Register form state
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('Electronics & Gadgets');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');

  // Post-registration success container
  const [regSuccess, setRegSuccess] = useState<{
    user: MarketplaceUser;
    token: string;
    role: 'buyer' | 'seller';
  } | null>(null);

  // Guest order track state
  const [trackOrderNum, setTrackOrderNum] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackSubmitting, setTrackSubmitting] = useState(false);
  const [trackError, setTrackError] = useState('');

  // Account dashboard state (when logged in)
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<SellerNotification[]>([]);
  const [disputeOrderId, setDisputeOrderId] = useState<number | null>(null);
  const [disputeReason, setDisputeReason] = useState('Item damaged or mismatched specifications');

  // Prevent background scrolling while modal is open
  useEffect(() => {
    if (!open) return;
    const origOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = origOverflow;
    };
  }, [open]);

  // Fetch orders and notifications when user is signed in
  useEffect(() => {
    if (!open || !authToken) return;
    const headers = { Authorization: `Bearer ${authToken}` };
    Promise.all([
      fetch('/api/orders', { headers }).then((r) => r.json()),
      fetch('/api/notifications', { headers }).then((r) => r.json()),
    ])
      .then(([ordData, notifData]) => {
        if (Array.isArray(ordData.orders)) setOrders(ordData.orders);
        if (Array.isArray(notifData.notifications)) setNotifications(notifData.notifications);
      })
      .catch(() => {});
  }, [open, authToken]);

  if (!open) return null;

  // Validation functions
  function validateEmail(val: string): string {
    const trimmed = val.trim();
    if (!trimmed) return 'Email address is required.';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      return 'Enter a valid email address (e.g. name@domain.com).';
    }
    return '';
  }

  function validateEthiopianPhone(val: string, isSeller: boolean): string {
    const clean = val.trim().replace(/[\s-]/g, '');
    if (!clean) {
      return isSeller ? 'Ethiopian phone number is required for seller verification.' : '';
    }
    const ethioPhoneRegex = /^(?:\+251|0)[97]\d{8}$/;
    if (!ethioPhoneRegex.test(clean)) {
      return 'Enter a valid Ethiopian phone number (e.g., 0911223344 or 0716904480).';
    }
    return '';
  }

  function validatePassword(val: string): string {
    if (!val) return 'Password is required.';
    if (val.length < 6) return 'Password must be at least 6 characters.';
    return '';
  }

  function validateName(val: string): string {
    if (!val.trim()) return 'Name is required.';
    if (val.trim().length < 2) return 'Name must be at least 2 characters.';
    return '';
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    if (!loginEmail.trim() || !loginPassword) {
      setLoginError('Email and password are required.');
      return;
    }
    setLoginSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Sign in failed. Check credentials.');
        return;
      }
      onAuthSuccess(data.token, data.user);
      onNotify(`Welcome back, ${data.user.name}.`);
      onClose();
    } catch {
      setLoginError('Network error connecting to authentication server.');
    } finally {
      setLoginSubmitting(false);
    }
  }

  async function handleAdminPasswordSetup(useGoogleProof: boolean) {
    setAdminSetupError('');
    if (!adminNewPassword || adminNewPassword.length < 8) {
      setAdminSetupError('New admin password must be at least 8 characters.');
      return;
    }
    if (adminNewPassword !== adminConfirmPassword) {
      setAdminSetupError('New password and confirmation do not match.');
      return;
    }

    setAdminSetupBusy(true);
    try {
      let firebaseIdToken = '';
      if (useGoogleProof) {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const cred = await signInWithPopup(auth, provider);
        firebaseIdToken = await cred.user.getIdToken();
      } else if (!adminProofSecret.trim()) {
        setAdminSetupError('Enter your current password or ADMIN_PASSCODE, or verify with Google.');
        setAdminSetupBusy(false);
        return;
      }

      const res = await fetch('/api/auth/admin-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          email: adminSetupEmail.trim().toLowerCase(),
          newPassword: adminNewPassword,
          ...(useGoogleProof
            ? { firebaseIdToken }
            : { currentPassword: adminProofSecret, passcode: adminProofSecret }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminSetupError(data.error || 'Unable to save admin password.');
        return;
      }
      onAuthSuccess(data.token, data.user);
      onNotify(`Admin password set and signed in as ${data.user.email}.`);
      setShowAdminPassSetup(false);
      setAdminNewPassword('');
      setAdminConfirmPassword('');
      setAdminProofSecret('');
      onClose();
    } catch (err) {
      setAdminSetupError(
        err instanceof Error ? err.message : 'Verification failed. Ensure popups are allowed or use Current Password / ADMIN_PASSCODE.'
      );
    } finally {
      setAdminSetupBusy(false);
    }
  }

  async function handleChangeAccountPassword(e: React.FormEvent) {
    e.preventDefault();
    setChangePassMsg('');
    if (!authToken) return;
    if (newAccountPass !== confirmAccountPass) {
      setChangePassMsg('New password and confirmation do not match.');
      return;
    }
    setChangePassBusy(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          currentPassword: currentAccountPass,
          newPassword: newAccountPass,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChangePassMsg(data.error || 'Password update failed.');
        return;
      }
      if (data.token && data.user) {
        onAuthSuccess(data.token, data.user);
      }
      setCurrentAccountPass('');
      setNewAccountPass('');
      setConfirmAccountPass('');
      setChangePassMsg('Password updated successfully.');
      onNotify('Account password updated.');
    } catch {
      setChangePassMsg('Network error updating password.');
    } finally {
      setChangePassBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    setLoginError('');
    setGoogleSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/firebase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Google sign-in verification failed.');
        return;
      }
      onAuthSuccess(data.token, data.user);
      onNotify(`Signed in as ${data.user.name}`);
      onClose();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Google sign-in cancelled.');
    } finally {
      setGoogleSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setGeneralError('');

    // Field-level validations
    const errors: Record<string, string> = {};
    const nameErr = validateName(name);
    if (nameErr) errors.name = nameErr;

    const emailErr = validateEmail(email);
    if (emailErr) errors.email = emailErr;

    const phoneErr = validateEthiopianPhone(phone, role === 'seller');
    if (phoneErr) errors.phone = phoneErr;

    const passErr = validatePassword(password);
    if (passErr) errors.password = passErr;

    if (role === 'seller' && !city.trim()) {
      errors.city = 'Operating city is required.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const cleanPhone = phone.trim().replace(/[\s-]/g, '');
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          businessName: role === 'seller' ? (businessName.trim() || name.trim()) : undefined,
          businessCategory: role === 'seller' ? businessCategory : undefined,
          email: email.trim().toLowerCase(),
          password,
          phone: cleanPhone,
          city: city.trim() || 'Addis Ababa',
          country: 'Ethiopia',
          role,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setGeneralError(data.error || 'Registration failed. Please check inputs.');
        return;
      }

      // Successful registration confirmed by server
      setRegSuccess({
        user: data.user,
        token: data.token,
        role,
      });
      onNotify(
        role === 'seller'
          ? 'Seller storefront registered! Pending Admin approval.'
          : 'Buyer account created successfully.'
      );
    } catch {
      setGeneralError('Network error connecting to registration server.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCompleteSuccess() {
    if (!regSuccess) return;
    onAuthSuccess(regSuccess.token, regSuccess.user);
    setRegSuccess(null);
    onClose();
  }

  async function handleGuestTrack(e: React.FormEvent) {
    e.preventDefault();
    setTrackError('');
    if (!trackOrderNum.trim()) {
      setTrackError('Enter your Order Number (e.g. FE-2026-...).');
      return;
    }
    setTrackSubmitting(true);
    try {
      const res = await fetch(
        `/api/orders?orderNumber=${encodeURIComponent(trackOrderNum.trim())}&phone=${encodeURIComponent(
          trackPhone.trim()
        )}`
      );
      const data = await res.json();
      if (!res.ok) {
        setTrackError(data.error || 'No matching order found for this number.');
        return;
      }
      setOrders(data.orders || []);
      if (!data.orders || data.orders.length === 0) {
        setTrackError('No order found matching this number and phone combination.');
      }
    } catch {
      setTrackError('Error retrieving order details.');
    } finally {
      setTrackSubmitting(false);
    }
  }

  async function handleFileDispute(orderId: number) {
    const res = await fetch('/api/disputes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        type: 'order_dispute',
        targetId: orderId,
        reason: disputeReason,
        details: `Buyer dispute on Order #${orderId}`,
      }),
    });
    if (res.ok) {
      setDisputeOrderId(null);
      onNotify('Dispute submitted for Trust & Safety review.');
    }
  }

  async function handleCancelOrder(orderId: number) {
    const res = await fetch(`/api/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not cancel order.');
      return;
    }
    onNotify('Order cancelled before shipment. Stock restored.');
    const refRes = await fetch('/api/orders', { headers: { Authorization: `Bearer ${authToken}` } });
    if (refRes.ok) {
      const refData = await refRes.json();
      if (Array.isArray(refData.orders)) setOrders(refData.orders);
    }
  }

  async function handleConfirmDelivery(orderId: number) {
    const res = await fetch(`/api/orders/${orderId}/confirm-delivery`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({}),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not confirm delivery.');
      return;
    }
    onNotify(
      d.order?.escrow_status === 'released'
        ? 'Delivery confirmed! Settlement released to seller wallet.'
        : 'Delivery confirmed!'
    );
    const refRes = await fetch('/api/orders', { headers: { Authorization: `Bearer ${authToken}` } });
    if (refRes.ok) {
      const refData = await refRes.json();
      if (Array.isArray(refData.orders)) setOrders(refData.orders);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="relative bg-[#FAF8F3] dark:bg-[#131B17] text-[#161A18] dark:text-[#F4EFE6] border border-[#E3DDD0] dark:border-[#24322A] rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col shadow-2xl my-auto">
        {/* Sticky Header with Accessible Close Button */}
        <div className="sticky top-0 z-20 bg-[#FAF8F3]/95 dark:bg-[#131B17]/95 backdrop-blur-md px-5 sm:px-6 py-3.5 border-b border-[#E3DDD0] dark:border-[#24322A] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {user ? (
              <UserIcon className="w-4 h-4 text-[#C59B38] shrink-0" />
            ) : mode === 'register' && role === 'seller' ? (
              <Store className="w-4 h-4 text-[#C59B38] shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#C59B38] shrink-0" />
            )}
            <h2
              id="auth-modal-title"
              className="font-display text-sm sm:text-base font-bold text-[#161A18] dark:text-[#FAF8F3] truncate"
            >
              {user
                ? `${user.name.split(' ')[0]} · Account Portal`
                : regSuccess
                  ? 'Registration Complete'
                  : mode === 'register'
                    ? role === 'seller'
                      ? 'Register Seller Storefront'
                      : 'Create Buyer Account'
                    : mode === 'login'
                      ? 'Sign In to FINDIT ETHIO'
                      : 'Track Guest Order'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0] dark:hover:bg-[#1E2A23] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Container with Bottom Padding for Mobile Nav safety */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24 md:pb-6 space-y-4">
          {/* Post-Registration Success View */}
          {regSuccess ? (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/40 text-[#121A15] dark:text-emerald-100 space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h3 className="font-display text-sm font-bold">
                    {regSuccess.role === 'seller'
                      ? 'Seller Storefront Registered Successfully!'
                      : 'Account Created Successfully!'}
                  </h3>
                </div>
                <p className="text-xs text-[#424B45] dark:text-emerald-200/90 leading-relaxed">
                  Welcome to FINDIT ETHIO, <strong>{regSuccess.user.name}</strong> ({regSuccess.user.email}).
                </p>
              </div>

              {regSuccess.role === 'seller' ? (
                <div className="p-4 rounded-xl bg-[#F4EFE6] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24322A] space-y-3 text-xs">
                  <p className="font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                    What happens next?
                  </p>
                  <ul className="space-y-2 text-[#4D5550] dark:text-[#C7D2CC]">
                    <li className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-[#0F291E] text-white text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        <strong>Profile Created in Database:</strong> Your storefront is set to <strong>PENDING REVIEW</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-[#0F291E] text-white text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        <strong>Administrator Review:</strong> To protect buyers from fraud, new seller storefronts undergo document review before listings go live to the public.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-[#0F291E] text-white text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <span>
                        <strong>Prepare Your Inventory:</strong> You can enter the Seller Dashboard right now to draft product listings, configure shipping options, and view commission policies.
                      </span>
                    </li>
                  </ul>
                  <p className="text-[11px] text-[#717A74] dark:text-[#8E9B93] pt-1">
                    Need expedited review? Reach out directly via WhatsApp / phone to our verification desk at <strong>{ADMIN_PHONE_LOCAL}</strong>.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#F4EFE6] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24322A] text-xs text-[#4D5550] dark:text-[#C7D2CC]">
                  Your buyer account is now active. You can track orders, save favorites to your wishlist, and enjoy non-custodial delivery settlement protection on every order.
                </div>
              )}

              <button
                type="button"
                onClick={handleCompleteSuccess}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
              >
                <span>{regSuccess.role === 'seller' ? 'Enter Seller Portal' : 'Start Shopping'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : user ? (
            /* Logged In Dashboard View */
            <div className="space-y-5">
              <div className="p-4 bg-[#F4EFE6] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24322A] rounded-xl flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-sm text-[#0F291E] dark:text-[#FAF8F3]">{user.name}</p>
                  <p className="text-[#5A635D] dark:text-[#A9B4AD]">
                    {user.email} · Role: <strong className="uppercase">{user.role}</strong>
                    {user.phone ? ` · ${user.phone}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-[#1E2A23] border border-[#DDD5C4] dark:border-[#2C3C32] rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#24322A] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <form
                onSubmit={handleChangeAccountPassword}
                className="p-4 border border-[#E3DDD0] dark:border-[#24322A] bg-white dark:bg-[#0D1310] rounded-xl space-y-2.5 text-xs"
              >
                <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  <Lock className="w-3.5 h-3.5 text-[#C59B38]" />
                  <span>Update / Add Password</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="password"
                    required
                    value={currentAccountPass}
                    onChange={(e) => setCurrentAccountPass(e.target.value)}
                    placeholder="Current password"
                    className="px-3 py-2 bg-[#FAF8F3] dark:bg-[#141D18] border border-[#DDD5C4] dark:border-[#24322A] rounded-lg"
                  />
                  <input
                    type="password"
                    required
                    minLength={user.role === 'admin' ? 8 : 6}
                    value={newAccountPass}
                    onChange={(e) => setNewAccountPass(e.target.value)}
                    placeholder={user.role === 'admin' ? 'New password (8+ chars)' : 'New password (6+ chars)'}
                    className="px-3 py-2 bg-[#FAF8F3] dark:bg-[#141D18] border border-[#DDD5C4] dark:border-[#24322A] rounded-lg"
                  />
                  <input
                    type="password"
                    required
                    value={confirmAccountPass}
                    onChange={(e) => setConfirmAccountPass(e.target.value)}
                    placeholder="Confirm new password"
                    className="px-3 py-2 bg-[#FAF8F3] dark:bg-[#141D18] border border-[#DDD5C4] dark:border-[#24322A] rounded-lg"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
                    {changePassMsg || 'Passwords are hashed securely on the server.'}
                  </span>
                  <button
                    type="submit"
                    disabled={changePassBusy}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-semibold"
                  >
                    {changePassBusy ? 'Saving...' : 'Save Password'}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <h3 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  Purchase History &amp; Orders
                </h3>
                {orders.length === 0 ? (
                  <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] py-4 text-center">
                    No orders recorded under this account yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-4 border border-[#E3DDD0] dark:border-[#24322A] bg-white dark:bg-[#0D1310] rounded-xl space-y-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                            {ord.order_number}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 bg-[#EFEAE0] dark:bg-[#1E2A23] rounded font-medium text-[11px]">
                              {ord.order_status} · {ord.payment_status.replace('_', ' ')}
                            </span>
                            {ord.escrow_status && (
                              <span
                                className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] ${
                                  ord.escrow_status === 'released'
                                    ? 'bg-[#E6EFE9] dark:bg-[#193323] text-[#0F291E] dark:text-[#E2BC5B]'
                                    : ord.escrow_status === 'held'
                                      ? 'bg-[#F4EFE2] dark:bg-[#242014] border border-[#C59B38]/50 text-[#8F6C1B] dark:text-[#E2BC5B]'
                                      : 'bg-[#EFEAE0] dark:bg-[#1E2A23] text-[#525D55] dark:text-[#C2CCC5]'
                                }`}
                              >
                                Payout Settlement: {ord.escrow_status}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1 text-[#4D5550] dark:text-[#C7D2CC]">
                          {ord.items.map((it) => (
                            <div key={it.id} className="flex items-center justify-between gap-2">
                              <span>
                                {it.product_title} × {it.quantity}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono tabular-nums">
                                  {formatMoney(it.unit_price_etb * it.quantity, currency, rates)}
                                </span>
                                {Boolean(it.is_digital) && (
                                  <a
                                    href={`/api/digital/download/${it.product_id}?order=${encodeURIComponent(
                                      ord.order_number
                                    )}&phone=${encodeURIComponent(ord.buyer_phone)}`}
                                    className="inline-flex items-center gap-1 text-[#0F291E] dark:text-[#E2BC5B] font-semibold underline"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>Download</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECE6DA] dark:border-[#24322A]">
                          <span className="font-mono font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums">
                            Total: {formatMoney(ord.total_etb, currency, rates)}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {ord.order_status !== 'cancelled' &&
                              ord.payment_status !== 'refunded' &&
                              (ord.order_status !== 'delivered' || ord.escrow_status === 'held') && (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmDelivery(ord.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0F291E] text-white rounded-lg font-semibold hover:bg-[#183D2D]"
                                >
                                  <PackageCheck className="w-3.5 h-3.5" />
                                  <span>Confirm Delivery &amp; Release Settlement</span>
                                </button>
                              )}
                            {!['shipped', 'delivered', 'cancelled', 'refunded'].includes(ord.order_status) && (
                              <button
                                type="button"
                                onClick={() => handleCancelOrder(ord.id)}
                                className="text-[#DC2626] font-medium hover:underline"
                              >
                                Cancel Order
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDisputeOrderId(disputeOrderId === ord.id ? null : ord.id)}
                              className="inline-flex items-center gap-1 text-[#5A635D] hover:text-[#DC2626]"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>Dispute</span>
                            </button>
                          </div>
                        </div>

                        {disputeOrderId === ord.id && (
                          <div className="flex gap-2 pt-2">
                            <input
                              value={disputeReason}
                              onChange={(e) => setDisputeReason(e.target.value)}
                              className="flex-1 px-2.5 py-1.5 text-xs bg-[#FAF8F3] dark:bg-[#141D18] border border-[#DDD5C4] dark:border-[#24322A] rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() => handleFileDispute(ord.id)}
                              className="px-3 py-1.5 bg-[#DC2626] text-white rounded-lg font-semibold"
                            >
                              Submit
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Unauthenticated Auth Tabs (Sign In, Create Account, Track Guest Order) */
            <>
              {/* Tab Selector */}
              <div className="flex gap-1 p-1 bg-[#EFEAE0] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24322A] rounded-xl">
                {(
                  [
                    ['login', 'Sign In'],
                    ['register', 'Create Account'],
                    ['track', 'Track Guest Order'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setMode(key);
                      setGeneralError('');
                      setLoginError('');
                      setFieldErrors({});
                    }}
                    className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      mode === key
                        ? 'bg-white dark:bg-[#1E2A23] text-[#0F291E] dark:text-white shadow-xs font-semibold'
                        : 'text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Mode 1: Sign In */}
              {mode === 'login' && (
                <form onSubmit={handleLogin} className="space-y-3.5 pt-1">
                  {loginError && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-900 rounded-xl text-xs text-red-600 dark:text-red-300 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#8A948E] absolute left-3 top-3 pointer-events-none" />
                      <input
                        required
                        type="email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24322A] rounded-xl text-[#161A18] dark:text-white outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                      Password *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#8A948E] absolute left-3 top-3 pointer-events-none" />
                      <input
                        required
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-10 py-2 text-xs bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24322A] rounded-xl text-[#161A18] dark:text-white outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 text-[#8A948E] hover:text-[#0F291E] dark:hover:text-white"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loginSubmitting}
                    className="w-full py-2.5 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:opacity-95 disabled:opacity-50 transition-opacity inline-flex items-center justify-center gap-2"
                  >
                    {loginSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{loginSubmitting ? 'Signing In...' : 'Sign In'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={googleSubmitting}
                    onClick={() => void handleGoogleSignIn()}
                    className="w-full py-2.5 text-xs font-semibold bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl hover:bg-[#F3EFE6] dark:hover:bg-[#1C2822] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    {googleSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-[#0F291E] dark:text-[#E2BC5B]" />}
                    <span>{googleSubmitting ? 'Connecting Google...' : 'Continue with Google'}</span>
                  </button>

                  <div className="pt-2 border-t border-[#E3DDD0] dark:border-[#24322A]">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAdminPassSetup((v) => !v);
                        setAdminSetupError('');
                      }}
                      className="text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:underline flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {showAdminPassSetup
                          ? 'Hide Admin Password Setup'
                          : `Admin Password Setup (${SUPPORT_EMAIL})`}
                      </span>
                    </button>

                    {showAdminPassSetup && (
                      <div className="mt-3 p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24322A] space-y-2.5 text-xs">
                        <p className="text-[11px] text-[#4D5550] dark:text-[#C7D2CC]">
                          Set or update the password for your Admin account (<strong>{SUPPORT_EMAIL}</strong>). Verify with your Google account or current password / <span className="font-mono">ADMIN_PASSCODE</span>.
                        </p>

                        {adminSetupError && (
                          <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-900 rounded-lg text-[11px] text-red-600 dark:text-red-300">
                            {adminSetupError}
                          </div>
                        )}

                        <input
                          type="email"
                          value={adminSetupEmail}
                          onChange={(e) => setAdminSetupEmail(e.target.value)}
                          placeholder={SUPPORT_EMAIL}
                          className="w-full px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DDD5C4] dark:border-[#24322A] rounded-lg"
                        />

                        <div className="relative">
                          <input
                            type={showAdminNewPassword ? 'text' : 'password'}
                            value={adminNewPassword}
                            onChange={(e) => setAdminNewPassword(e.target.value)}
                            placeholder="New Admin Password (min 8 characters)"
                            className="w-full pl-3 pr-9 py-2 bg-white dark:bg-[#141D18] border border-[#DDD5C4] dark:border-[#24322A] rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminNewPassword((v) => !v)}
                            className="absolute right-2.5 top-2 text-[#8A948E]"
                            aria-label="Toggle new admin password visibility"
                          >
                            {showAdminNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>

                        <input
                          type={showAdminNewPassword ? 'text' : 'password'}
                          value={adminConfirmPassword}
                          onChange={(e) => setAdminConfirmPassword(e.target.value)}
                          placeholder="Confirm New Admin Password"
                          className="w-full px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DDD5C4] dark:border-[#24322A] rounded-lg"
                        />

                        <button
                          type="button"
                          disabled={adminSetupBusy}
                          onClick={() => void handleAdminPasswordSetup(true)}
                          className="w-full py-2 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold"
                        >
                          {adminSetupBusy ? 'Verifying...' : 'Verify with Google & Save Password'}
                        </button>

                        <div className="flex gap-2 pt-1">
                          <input
                            type="password"
                            value={adminProofSecret}
                            onChange={(e) => setAdminProofSecret(e.target.value)}
                            placeholder="Or Current Password / ADMIN_PASSCODE"
                            className="flex-1 px-3 py-1.5 bg-white dark:bg-[#141D18] border border-[#DDD5C4] dark:border-[#24322A] rounded-lg text-[11px]"
                          />
                          <button
                            type="button"
                            disabled={adminSetupBusy}
                            onClick={() => void handleAdminPasswordSetup(false)}
                            className="px-3 py-1.5 rounded-lg border border-[#0F291E] dark:border-[#C59B38] text-[#0F291E] dark:text-[#E2BC5B] font-semibold text-[11px]"
                          >
                            Save Password
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </form>
              )}

              {/* Mode 2: Create Account (Buyer or Seller) */}
              {mode === 'register' && (
                <form onSubmit={handleRegister} className="space-y-3.5 pt-1">
                  {/* Account Type Toggle */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRole('buyer');
                        setFieldErrors({});
                      }}
                      className={`p-2.5 text-xs font-semibold rounded-xl border flex items-center justify-center gap-2 transition-colors ${
                        role === 'buyer'
                          ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] border-[#0F291E] dark:border-[#C59B38] shadow-xs'
                          : 'bg-[#F4EFE6] dark:bg-[#0C120F] text-[#5A635D] dark:text-[#A9B4AD] border-[#DDD5C4] dark:border-[#24322A]'
                      }`}
                    >
                      <UserIcon className="w-3.5 h-3.5" />
                      <span>Buyer Account</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRole('seller');
                        setFieldErrors({});
                      }}
                      className={`p-2.5 text-xs font-semibold rounded-xl border flex items-center justify-center gap-2 transition-colors ${
                        role === 'seller'
                          ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] border-[#0F291E] dark:border-[#C59B38] shadow-xs'
                          : 'bg-[#F4EFE6] dark:bg-[#0C120F] text-[#5A635D] dark:text-[#A9B4AD] border-[#DDD5C4] dark:border-[#24322A]'
                      }`}
                    >
                      <Store className="w-3.5 h-3.5" />
                      <span>Seller Storefront</span>
                    </button>
                  </div>

                  {generalError && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-900 rounded-xl text-xs text-red-600 dark:text-red-300 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{generalError}</span>
                    </div>
                  )}

                  {role === 'seller' && (
                    <div className="p-3 bg-[#EFEAE0] dark:bg-[#19231E] border border-[#DDD5C4] dark:border-[#24322A] rounded-xl text-xs text-[#4D5550] dark:text-[#C7D2CC]">
                      <p className="font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                        Seller Storefront Registration
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed">
                        Register your merchant identity to receive seller tools, upload products, and accept verified orders. Storefronts undergo fast Admin review before going live.
                      </p>
                    </div>
                  )}

                  {/* Full Name / Store Name */}
                  <div>
                    <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                      {role === 'seller' ? 'Store / Business Name *' : 'Full Name *'}
                    </label>
                    <div className="relative">
                      {role === 'seller' ? (
                        <Store className="w-4 h-4 text-[#8A948E] absolute left-3 top-3 pointer-events-none" />
                      ) : (
                        <UserIcon className="w-4 h-4 text-[#8A948E] absolute left-3 top-3 pointer-events-none" />
                      )}
                      <input
                        required
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (fieldErrors.name) {
                            setFieldErrors((prev) => ({ ...prev, name: '' }));
                          }
                        }}
                        onBlur={() => {
                          const err = validateName(name);
                          if (err) setFieldErrors((p) => ({ ...p, name: err }));
                        }}
                        placeholder={role === 'seller' ? 'e.g. Bole Electronics or Addis Crafts' : 'e.g. Abebe Bikila'}
                        className={`w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#0D1310] border rounded-xl text-[#161A18] dark:text-white outline-none ${
                          fieldErrors.name
                            ? 'border-red-500'
                            : 'border-[#DDD5C4] dark:border-[#24322A] focus:border-[#0F291E] dark:focus:border-[#C59B38]'
                        }`}
                      />
                    </div>
                    {fieldErrors.name && (
                      <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{fieldErrors.name}</p>
                    )}
                  </div>

                  {role === 'seller' && (
                    <div>
                      <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                        Primary Business Category *
                      </label>
                      <select
                        value={businessCategory}
                        onChange={(e) => setBusinessCategory(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24322A] rounded-xl text-[#161A18] dark:text-white outline-none"
                      >
                        <option value="Electronics & Gadgets">Electronics &amp; Gadgets</option>
                        <option value="Ethiopian Coffee & Spices">Ethiopian Coffee &amp; Spices</option>
                        <option value="Fashion, Textiles & Leather">Fashion, Textiles &amp; Leather</option>
                        <option value="Art, Handmade & Souvenirs">Art, Handmade &amp; Souvenirs</option>
                        <option value="Vehicles & Automotive">Vehicles &amp; Automotive</option>
                        <option value="Real Estate & Rentals">Real Estate &amp; Rentals</option>
                        <option value="Local Services & Maintenance">Local Services &amp; Maintenance</option>
                        <option value="B2B Wholesale & Agriculture">B2B Wholesale &amp; Agriculture</option>
                      </select>
                    </div>
                  )}

                  {/* Email */}
                  <div>
                    <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#8A948E] absolute left-3 top-3 pointer-events-none" />
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (fieldErrors.email) {
                            setFieldErrors((prev) => ({ ...prev, email: '' }));
                          }
                        }}
                        onBlur={() => {
                          const err = validateEmail(email);
                          if (err) setFieldErrors((p) => ({ ...p, email: err }));
                        }}
                        placeholder="you@domain.com"
                        className={`w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#0D1310] border rounded-xl text-[#161A18] dark:text-white outline-none ${
                          fieldErrors.email
                            ? 'border-red-500'
                            : 'border-[#DDD5C4] dark:border-[#24322A] focus:border-[#0F291E] dark:focus:border-[#C59B38]'
                        }`}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{fieldErrors.email}</p>
                    )}
                  </div>

                  {/* Phone & City Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                        Ethiopian Phone {role === 'seller' ? '*' : '(Optional)'}
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#8A948E] absolute left-3 top-3 pointer-events-none" />
                        <input
                          required={role === 'seller'}
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            if (fieldErrors.phone) {
                              setFieldErrors((prev) => ({ ...prev, phone: '' }));
                            }
                          }}
                          onBlur={() => {
                            const err = validateEthiopianPhone(phone, role === 'seller');
                            if (err) setFieldErrors((p) => ({ ...p, phone: err }));
                          }}
                          placeholder="0911223344 or 07..."
                          className={`w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#0D1310] border rounded-xl text-[#161A18] dark:text-white font-mono outline-none ${
                            fieldErrors.phone
                              ? 'border-red-500'
                              : 'border-[#DDD5C4] dark:border-[#24322A] focus:border-[#0F291E] dark:focus:border-[#C59B38]'
                          }`}
                        />
                      </div>
                      {fieldErrors.phone && (
                        <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{fieldErrors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                        Operating City *
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-[#8A948E] absolute left-3 top-3 pointer-events-none" />
                        <select
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24322A] rounded-xl text-[#161A18] dark:text-white outline-none"
                        >
                          <option value="Addis Ababa">Addis Ababa</option>
                          <option value="Hawassa">Hawassa</option>
                          <option value="Bahir Dar">Bahir Dar</option>
                          <option value="Adama">Adama</option>
                          <option value="Arba Minch">Arba Minch</option>
                          <option value="Dire Dawa">Dire Dawa</option>
                          <option value="Mekelle">Mekelle</option>
                          <option value="Bishoftu">Bishoftu</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Password with Visibility Toggle */}
                  <div>
                    <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                      Password (min 6 characters) *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#8A948E] absolute left-3 top-3 pointer-events-none" />
                      <input
                        required
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (fieldErrors.password) {
                            setFieldErrors((prev) => ({ ...prev, password: '' }));
                          }
                        }}
                        onBlur={() => {
                          const err = validatePassword(password);
                          if (err) setFieldErrors((p) => ({ ...p, password: err }));
                        }}
                        placeholder="••••••••"
                        className={`w-full pl-9 pr-10 py-2 text-xs bg-white dark:bg-[#0D1310] border rounded-xl text-[#161A18] dark:text-white outline-none ${
                          fieldErrors.password
                            ? 'border-red-500'
                            : 'border-[#DDD5C4] dark:border-[#24322A] focus:border-[#0F291E] dark:focus:border-[#C59B38]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 text-[#8A948E] hover:text-[#0F291E] dark:hover:text-white"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{fieldErrors.password}</p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:opacity-95 disabled:opacity-50 transition-opacity inline-flex items-center justify-center gap-2"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {submitting
                        ? role === 'seller'
                          ? 'Registering Seller Profile...'
                          : 'Creating Account...'
                        : role === 'seller'
                          ? 'Register Seller Storefront'
                          : 'Create Buyer Account'}
                    </span>
                  </button>
                </form>
              )}

              {/* Mode 3: Guest Order Tracking */}
              {mode === 'track' && (
                <div className="space-y-4 pt-1">
                  <form onSubmit={handleGuestTrack} className="space-y-3">
                    {trackError && (
                      <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-900 rounded-xl text-xs text-amber-800 dark:text-amber-200">
                        {trackError}
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                        Order Number *
                      </label>
                      <input
                        required
                        value={trackOrderNum}
                        onChange={(e) => setTrackOrderNum(e.target.value)}
                        placeholder="e.g. FE-2026-..."
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24322A] rounded-xl text-[#161A18] dark:text-white font-mono outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                        Buyer Phone Number *
                      </label>
                      <input
                        required
                        value={trackPhone}
                        onChange={(e) => setTrackPhone(e.target.value)}
                        placeholder="e.g. 0911223344"
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24322A] rounded-xl text-[#161A18] dark:text-white font-mono outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={trackSubmitting}
                      className="w-full py-2.5 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:opacity-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
                    >
                      {trackSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <PackageCheck className="w-3.5 h-3.5" />
                      <span>{trackSubmitting ? 'Searching...' : 'Track Order Status'}</span>
                    </button>
                  </form>

                  {orders.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="p-4 bg-[#F4EFE6] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24322A] rounded-xl text-xs space-y-1.5"
                        >
                          <div className="flex justify-between font-bold">
                            <span className="font-mono text-[#0F291E] dark:text-[#FAF8F3]">
                              {ord.order_number}
                            </span>
                            <span className="uppercase text-[11px] px-2 py-0.5 rounded bg-white dark:bg-[#1E2A23]">
                              {ord.order_status}
                            </span>
                          </div>
                          <p className="text-[#4D5550] dark:text-[#C7D2CC]">
                            Destination: {ord.delivery_city}, {ord.delivery_country}
                          </p>
                          <p className="text-[#4D5550] dark:text-[#C7D2CC]">
                            Payment: {ord.payment_method} ({ord.payment_status.replace('_', ' ')})
                          </p>
                          <p className="font-mono font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                            Total: {formatMoney(ord.total_etb, currency, rates)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
