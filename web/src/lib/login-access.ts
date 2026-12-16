export const ACCOUNT_BANNED_MESSAGE = "Your account has been banned. Please contact iLearn support for help.";
export const INVALID_LOGIN_MESSAGE = "Invalid email or password. If your account has been banned, please contact iLearn support.";

export function getLoginErrorMessage(error: { code?: string; message: string }) {
  if (error.code === "user_banned" || /\b(user|account) (is |has been )?(banned|suspended|disabled)\b/i.test(error.message)) {
    return ACCOUNT_BANNED_MESSAGE;
  }
  if (error.code === "invalid_credentials" || /invalid login credentials|invalid email or password/i.test(error.message)) {
    return INVALID_LOGIN_MESSAGE;
  }
  return error.message;
}
