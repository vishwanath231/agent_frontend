/**
 * Automatic demo sign-in on the login page (the server's DEMO_LOGIN_EMAIL; development, test and demo profiles only).
 * It pauses when someone chooses Sign out, so the next person can sign in with their own account (also after a reload
 * and in other tabs), and resumes after the next demo sign-in. Only this flag is stored, never an account or password.
 */
const PAUSE_KEY = "auth.demoAutoSignInPaused";

export function demoAutoSignInPaused(): boolean {
  try {
    return localStorage.getItem(PAUSE_KEY) === "1";
  } catch {
    return true; // storage unavailable: a pause could not be kept, so never sign in automatically (the button still works)
  }
}

export function pauseDemoAutoSignIn() {
  try {
    localStorage.setItem(PAUSE_KEY, "1");
  } catch {
    // storage unavailable: demoAutoSignInPaused() already answers true
  }
}

export function resumeDemoAutoSignIn() {
  try {
    localStorage.removeItem(PAUSE_KEY);
  } catch {
    // storage unavailable
  }
}
