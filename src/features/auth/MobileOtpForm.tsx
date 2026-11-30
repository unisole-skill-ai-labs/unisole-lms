import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import {
  Phone,
  User,
  GraduationCap,
  BookOpen,
  ArrowRight,
  AlertCircle,
  Sparkles,
  ChevronDown,
  KeyRound,
  RotateCcw,
  MessageSquare,
  Eye,
  EyeOff,
} from "lucide-react";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import ChangePasswordForm from "../../components/auth/ChangePasswordForm";
import {
  useCheckUserMutation,
  useLoginMutation,
  useSendOtpMutation,
  useVerifyOtpMutation,
  useGetCollegesQuery,
  useGetBranchesQuery,
  useGetAuthMethodsQuery,
  usePasswordLoginMutation,
  useChangePasswordMutation,
} from "../../store/apiSlice";
import { setCredentials } from "../../store/authSlice";
import { extractErrorMessage } from "../../utils/error";
import { getWebsiteUrl } from "../../utils/env";

type AuthStep = "PHONE" | "OTP" | "PROFILE_SETUP" | "CHANGE_PASSWORD";

interface MobileOtpFormProps {
  initialMode?: "login" | "register";
}

const DEFAULT_COLLEGES = [
  { id: "dtu", name: "Delhi Technological University (DTU)" },
  { id: "iitd", name: "Indian Institute of Technology Delhi (IITD)" },
  { id: "nsut", name: "Netaji Subhas University of Technology (NSUT)" },
  { id: "iiitd", name: "Indraprastha Institute of Information Technology Delhi (IIITD)" },
  { id: "nit", name: "National Institute of Technology (NIT)" },
  { id: "au", name: "Anna University" },
  { id: "other", name: "Other University / College" },
];

const DEFAULT_BRANCHES = [
  { id: "cse", name: "Computer Science & Engineering (CSE)" },
  { id: "it", name: "Information Technology (IT)" },
  { id: "aiml", name: "Artificial Intelligence & Machine Learning (AIML)" },
  { id: "ds", name: "Data Science & Big Data Analytics" },
  { id: "ece", name: "Electronics & Communication Engineering (ECE)" },
  { id: "eee", name: "Electrical & Electronics Engineering (EEE)" },
  { id: "mech", name: "Mechanical Engineering (MECH)" },
  { id: "civil", name: "Civil Engineering (CIVIL)" },
  { id: "cs", name: "Cyber Security & Digital Forensics" },
  { id: "bca_mca", name: "Computer Applications (BCA / MCA)" },
  { id: "bba_mba", name: "Management & Business Studies (BBA / MBA)" },
  { id: "other", name: "Other / Multidisciplinary" },
];

export default function MobileOtpForm({ initialMode = "login" }: MobileOtpFormProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const from =
    new URLSearchParams(location.search).get("redirect") ||
    (location.state as any)?.from?.pathname ||
    "/dashboard";

  // Form states
  const [step, setStep] = useState<AuthStep>("PHONE");
  const [authMode, setAuthMode] = useState<"OTP" | "PASSWORD">("OTP");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mustChangeToken, setMustChangeToken] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [deliveryChannel, setDeliveryChannel] = useState<"WHATSAPP" | "SMS">("WHATSAPP");
  const [otpSendFailedChannel, setOtpSendFailedChannel] = useState<"WHATSAPP" | "SMS" | null>(null);
  const [name, setName] = useState("");
  const [selectedCollege, setSelectedCollege] = useState("");
  const [customCollege, setCustomCollege] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [customBranch, setCustomBranch] = useState("");

  // Data queries for dropdowns
  const { data: serverColleges = [] } = useGetCollegesQuery(undefined);
  const selectedCollegeObj = serverColleges.find(
    (c: any) => c.name === selectedCollege || c.id === selectedCollege
  );
  const { data: serverBranches = [] } = useGetBranchesQuery(selectedCollegeObj?.id);

  const collegeOptions = serverColleges.length > 0 ? serverColleges : DEFAULT_COLLEGES;
  const branchOptions = serverBranches.length > 0 ? serverBranches : DEFAULT_BRANCHES;

  const queryParams = new URLSearchParams(location.search);
  const initialError =
    queryParams.get("error") === "session_expired"
      ? "Session expired, please log in"
      : queryParams.get("message") || (location.state as any)?.error || "";
  const [errorMsg, setErrorMsg] = useState(initialError);

  const [checkUserMutation, { isLoading: isCheckingUser }] = useCheckUserMutation();
  const [loginMutation, { isLoading: isLoggingIn }] = useLoginMutation();
  const [sendOtpMutation, { isLoading: isSendingOtp }] = useSendOtpMutation();
  const [verifyOtpMutation, { isLoading: isVerifyingOtp }] = useVerifyOtpMutation();
  const { data: authMethods } = useGetAuthMethodsQuery();
  const passwordLoginEnabled = Boolean(authMethods?.passwordLoginEnabled);
  const [passwordLoginMutation, { isLoading: isPasswordLoggingIn }] = usePasswordLoginMutation();
  const [changePasswordMutation, { isLoading: isChangingPassword }] = useChangePasswordMutation();

  const isRoadshowMode = import.meta.env.VITE_ROADSHOW_MODE === "true";

  const requestOtp = async (cleanPhone: string, targetChannel: "WHATSAPP" | "SMS") => {
    setErrorMsg("");
    try {
      const otpRes: any = await sendOtpMutation({ phone: cleanPhone, channel: targetChannel }).unwrap();
      if (otpRes?.success === false) {
        setOtpSendFailedChannel(targetChannel);
        setErrorMsg(
          otpRes?.message ||
            "We could not send the code right now. Try SMS or password login, or contact support."
        );
        return false;
      }
      setOtpSendFailedChannel(null);
      setDeliveryChannel(targetChannel);
      setStep("OTP");
      return true;
    } catch (err) {
      setOtpSendFailedChannel(targetChannel);
      setErrorMsg(extractErrorMessage(err, "Failed to send verification code. Please try again."));
      return false;
    }
  };

  // Step 1b: Password Login
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanPhone = phone.replace(/\D/g, "");
    if (!cleanPhone || cleanPhone.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password");
      return;
    }

    try {
      const response: any = await passwordLoginMutation({
        phone: cleanPhone,
        password,
      }).unwrap();

      if (response?.mustChangePassword) {
        setMustChangeToken(response.token || response.accessToken);
        setPassword("");
        setStep("CHANGE_PASSWORD");
        return;
      }

      dispatch(setCredentials(response));
      navigate(from, { replace: true });
    } catch (err: any) {
      if (err?.status === 401 && err?.data?.code !== "TEMP_PASSWORD_EXPIRED") {
        setErrorMsg(
          "Wrong phone number or password. You can also log in with the code, or ask your coordinator for a password."
        );
        return;
      }
      setErrorMsg(extractErrorMessage(err, "Wrong phone number or password. You can also log in with the code, or ask your coordinator for a password."));
    }
  };

  // Step 1: User enters phone number and clicks continue
  const handlePhoneSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg("");

    const cleanPhone = phone.replace(/\D/g, "");
    if (!cleanPhone || cleanPhone.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number");
      return;
    }

    try {
      const checkRes = await checkUserMutation({ phone: cleanPhone }).unwrap();

      if (isRoadshowMode) {
        if (checkRes.exists && checkRes.user) {
          // User exists: roadshow direct login shortcut
          const response = await loginMutation({ phone: cleanPhone }).unwrap();
          dispatch(setCredentials(response));
          navigate(from, { replace: true });
        } else {
          // New user: ask for Name, College, Branch
          setStep("PROFILE_SETUP");
        }
      } else {
        // Standard OTP verification flow (Default)
        if (!checkRes.exists || !checkRes.user) {
          setStep("PROFILE_SETUP");
        } else {
          await requestOtp(cleanPhone, "WHATSAPP");
        }
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, "Unable to verify mobile number. Please try again."));
    }
  };

  // Step 2: New user fills profile and completes registration
  const handleProfileSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg("");

    const cleanPhone = phone.replace(/\D/g, "");
    if (!cleanPhone || cleanPhone.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number");
      setStep("PHONE");
      return;
    }

    if (!name.trim()) {
      setErrorMsg("Please enter your full name");
      return;
    }

    const effectiveCollege =
      selectedCollege === "other" || selectedCollege === "Other University / College"
        ? customCollege.trim()
        : selectedCollege.trim();

    if (!effectiveCollege) {
      setErrorMsg("Please select or enter your college / university");
      return;
    }

    const effectiveBranch =
      selectedBranch === "other" || selectedBranch === "Other / Multidisciplinary"
        ? customBranch.trim()
        : selectedBranch.trim();

    if (!effectiveBranch) {
      setErrorMsg("Please select or enter your branch / field of study");
      return;
    }

    if (isRoadshowMode) {
      try {
        const response = await loginMutation({
          phone: cleanPhone,
          name: name.trim(),
          collegeName: effectiveCollege,
          collegeId: selectedCollegeObj?.id || undefined,
          branch: effectiveBranch,
        }).unwrap();

        dispatch(setCredentials(response));
        navigate(from, { replace: true });
      } catch (err) {
        setErrorMsg(extractErrorMessage(err, "Failed to complete registration. Please try again."));
      }
    } else {
      // Send OTP to verify new registration
      await requestOtp(cleanPhone, "WHATSAPP");
    }
  };

  // Step 3: Verify OTP
  const handleOtpSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg("");

    const cleanOtp = otp.trim();
    if (!cleanOtp) {
      setErrorMsg("Please enter the verification code");
      return;
    }

    const cleanPhone = phone.replace(/\D/g, "");
    const effectiveCollege =
      selectedCollege === "other" || selectedCollege === "Other University / College"
        ? customCollege.trim()
        : selectedCollege.trim();
    const effectiveBranch =
      selectedBranch === "other" || selectedBranch === "Other / Multidisciplinary"
        ? customBranch.trim()
        : selectedBranch.trim();

    try {
      const response = await verifyOtpMutation({
        phone: cleanPhone,
        otp: cleanOtp,
        name: name ? name.trim() : undefined,
        collegeName: effectiveCollege || undefined,
        collegeId: selectedCollegeObj?.id || undefined,
        branch: effectiveBranch || undefined,
      }).unwrap();

      dispatch(setCredentials(response));
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, "Invalid or expired verification code. Please check and try again."));
    }
  };

  return (
    <div className="p-6 sm:p-8 max-w-md w-full mx-auto shadow-2xl border border-zinc-200/80 dark:border-zinc-800 rounded-3xl bg-white dark:bg-zinc-900 ">
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mb-3 shadow-inner">
          <Phone className="w-6 h-6" />
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight">
          {step === "PROFILE_SETUP" ? "Complete Registration" : "Login / Register"}
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          {step === "PROFILE_SETUP"
            ? "Enter your details to create your Unisole LMS student account"
            : "Enter your 10-digit mobile number to access your pathways and courses"}
        </p>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-400 space-y-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {otpSendFailedChannel && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => requestOtp(phone.replace(/\D/g, ""), otpSendFailedChannel)}
                disabled={isSendingOtp}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => requestOtp(phone.replace(/\D/g, ""), "SMS")}
                disabled={isSendingOtp}
                className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-zinc-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Send code by SMS instead
              </button>
              {passwordLoginEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("PASSWORD");
                    setStep("PHONE");
                    setErrorMsg("");
                    setOtpSendFailedChannel(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-zinc-900 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  Login with Password
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {step === "PHONE" && passwordLoginEnabled && (
        <div
          className="grid grid-cols-2 gap-1.5 p-1 mb-4 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/70 dark:border-zinc-700/70"
          role="tablist"
          aria-label="Login method"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "OTP"}
            onClick={() => {
              setAuthMode("OTP");
              setErrorMsg("");
            }}
            className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              authMode === "OTP"
                ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-xs"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            Code (WhatsApp / SMS)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "PASSWORD"}
            onClick={() => {
              setAuthMode("PASSWORD");
              setErrorMsg("");
              setOtpSendFailedChannel(null);
            }}
            className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              authMode === "PASSWORD"
                ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-xs"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            Password
          </button>
        </div>
      )}

      {step === "PHONE" && authMode === "PASSWORD" && passwordLoginEnabled && (
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500 dark:text-zinc-400 flex items-center gap-1 border-r border-zinc-200 dark:border-zinc-800 pr-2 font-mono">
                🇮🇳 +91
              </div>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                maxLength={10}
                required
                className="w-full pl-20 pr-4 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-base sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3.5 pr-11 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-base sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-1.5">
              No password set? Ask your admin to set a password, or use a code.
            </p>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            loading={isPasswordLoggingIn}
            icon={ArrowRight}
          >
            Sign in with Password
          </Button>
        </form>
      )}

      {step === "PHONE" && (authMode === "OTP" || !passwordLoginEnabled) && (
        /* STEP 1: Phone */
        <form onSubmit={handlePhoneSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500 dark:text-zinc-400 flex items-center gap-1 border-r border-zinc-200 dark:border-zinc-800 pr-2 font-mono">
                🇮🇳 +91
              </div>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                maxLength={10}
                required
                autoFocus
                className="w-full pl-20 pr-4 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-base sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono font-bold"
              />
            </div>
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-1">
              New or existing learner — enter mobile number to start instantly.
            </p>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            loading={isCheckingUser || isLoggingIn || isSendingOtp}
            icon={ArrowRight}
          >
            {isRoadshowMode ? "Continue to Start" : "Get OTP Code"}
          </Button>

          <p className="text-[11px] text-center text-zinc-400 dark:text-zinc-500 pt-1">
            {isRoadshowMode ? "Direct instant authentication enabled." : "A 4-digit verification code will be sent."}
          </p>
        </form>
      )}

      {step === "OTP" && (
        /* STEP: Verification Code */
        <form onSubmit={handleOtpSubmit} className="space-y-4 ">
          <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/40 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-medium">
              <Phone className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Mobile: <strong>+91 {phone}</strong></span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
                {deliveryChannel === "WHATSAPP" ? "WhatsApp" : "SMS"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep("PHONE");
                setOtp("");
                setErrorMsg("");
              }}
              className="min-h-[44px] px-2 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer flex items-center"
            >
              Change
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Verification Code <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                <KeyRound className="w-4 h-4" />
              </div>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                placeholder="Enter code (e.g. 1234)"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                required
                autoFocus
                className="w-full pl-10 pr-4 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-base sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono font-bold tracking-widest text-center"
              />
            </div>
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-1">
              {deliveryChannel === "WHATSAPP"
                ? "Enter the verification code sent to your WhatsApp."
                : "Enter the verification code sent via SMS to your mobile."}
            </p>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            loading={isVerifyingOtp}
            icon={ArrowRight}
          >
            Verify & Start Learning
          </Button>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1 text-xs">
            <button
              type="button"
              onClick={() => requestOtp(phone.replace(/\D/g, ""), deliveryChannel)}
              disabled={isSendingOtp}
              className="min-h-[44px] px-3 text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Resend Code</span>
            </button>

            {deliveryChannel === "WHATSAPP" ? (
              <button
                type="button"
                onClick={() => requestOtp(phone.replace(/\D/g, ""), "SMS")}
                disabled={isSendingOtp}
                className="min-h-[44px] px-3 text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-semibold transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Send code by SMS instead</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  setErrorMsg("");
                  try {
                    setDeliveryChannel("WHATSAPP");
                    await sendOtpMutation({ phone: phone.replace(/\D/g, ""), channel: "WHATSAPP" }).unwrap();
                  } catch (err) {
                    setErrorMsg(extractErrorMessage(err, "Failed to send code via WhatsApp"));
                  }
                }}
                disabled={isSendingOtp}
                className="min-h-[44px] px-3 text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-semibold transition-colors cursor-pointer"
              >
                <span>Send via WhatsApp instead</span>
              </button>
            )}
          </div>
        </form>
      )}

      {step === "PROFILE_SETUP" && (
        /* STEP 2: New User Profile Details */
        <form onSubmit={handleProfileSubmit} className="space-y-3.5 ">
          <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/40 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-medium">
              <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Learner Mobile: <strong>+91 {phone}</strong></span>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep("PHONE");
                setErrorMsg("");
              }}
              className="min-h-[44px] px-2 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer flex items-center"
            >
              Change
            </button>
          </div>

          <Input
            label="Full Name *"
            type="text"
            required
            autoFocus
            placeholder="e.g. Alex Sharma"
            value={name}
            onChange={(e) => setName(e.target.value)}
            icon={User}
          />

          {/* College Name Dropdown */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
              College / University <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <GraduationCap className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedCollege}
                onChange={(e) => setSelectedCollege(e.target.value)}
                required
                className="w-full pl-10 pr-9 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-base sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
              >
                <option value="">-- Select Your College / University --</option>
                {collegeOptions.map((c: any) => (
                  <option key={c.id || c.slug || c.name} value={c.name}>
                    {c.name} {c.shortName ? `(${c.shortName})` : ""}
                  </option>
                ))}
                <option value="other">Other University / College (Specify below)</option>
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {(selectedCollege === "other" || selectedCollege === "Other University / College") && (
              <div className="pt-2 ">
                <Input
                  label="Specify College / University Name *"
                  type="text"
                  required
                  placeholder="Enter your college name"
                  value={customCollege}
                  onChange={(e) => setCustomCollege(e.target.value)}
                  icon={GraduationCap}
                />
              </div>
            )}
          </div>

          {/* Academic Branch Dropdown */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
              Branch / Specialization <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <BookOpen className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                required
                className="w-full pl-10 pr-9 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-base sm:text-sm text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
              >
                <option value="">-- Select Your Academic Branch --</option>
                {branchOptions.map((b: any) => (
                  <option key={b.id || b.code || b.name} value={b.name}>
                    {b.name} {b.code ? `(${b.code})` : ""}
                  </option>
                ))}
                <option value="other">Other / Multidisciplinary (Specify below)</option>
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {(selectedBranch === "other" || selectedBranch === "Other / Multidisciplinary") && (
              <div className="pt-2 ">
                <Input
                  label="Specify Branch / Stream Name *"
                  type="text"
                  required
                  placeholder="e.g. Chemical, Biotechnology, etc."
                  value={customBranch}
                  onChange={(e) => setCustomBranch(e.target.value)}
                  icon={BookOpen}
                />
              </div>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full mt-2"
            loading={isLoggingIn}
            icon={ArrowRight}
          >
            Start Learning Now
          </Button>
        </form>
      )}

      {step === "CHANGE_PASSWORD" && (
        <ChangePasswordForm
          requireCurrentPassword={false}
          isLoading={isChangingPassword}
          title="Change Temporary Password"
          subtitle="For your security, please set a personal password before continuing."
          onSubmit={async ({ newPassword }) => {
            const res: any = await changePasswordMutation({
              token: mustChangeToken || undefined,
              newPassword,
            }).unwrap();
            setMustChangeToken(null);
            dispatch(setCredentials(res));
            navigate(from, { replace: true });
          }}
        />
      )}

      {/* Back to unisole.org link */}
      <div className="pt-4 mt-4 border-t border-zinc-100 dark:border-zinc-800 text-center">
        <a
          href={getWebsiteUrl()}
          className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors font-medium"
        >
          ← Back to unisole.org
        </a>
      </div>
    </div>
  );
}
