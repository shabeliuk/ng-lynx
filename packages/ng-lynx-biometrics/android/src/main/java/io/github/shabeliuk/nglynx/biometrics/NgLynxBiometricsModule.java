// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.biometrics;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricManager.Authenticators;
import androidx.biometric.BiometricPrompt;
import androidx.fragment.app.FragmentActivity;
import com.lynx.jsbridge.LynxContextModule;
import com.lynx.jsbridge.LynxMethod;
import com.lynx.jsbridge.LynxNativeModule;
import com.lynx.react.bridge.Callback;
import com.lynx.react.bridge.JavaOnlyMap;
import com.lynx.react.bridge.ReadableMap;
import com.lynx.tasm.behavior.LynxContext;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Fingerprint, face and the screen lock for {@code LynxBiometrics} (src/biometrics.ts).
 *
 * <p>Only strong (Class 3) biometrics count: the ones Android also lets unlock a key.
 */
@LynxNativeModule(name = "NgLynxBiometrics")
public final class NgLynxBiometricsModule extends LynxContextModule {
  // One prompt at a time, in the whole app.
  private static final AtomicBoolean PROMPTING = new AtomicBoolean(false);

  private final Handler mainThread = new Handler(Looper.getMainLooper());
  // The open prompt, so closing the page closes it. Main thread only.
  @Nullable private BiometricPrompt openPrompt;

  public NgLynxBiometricsModule(LynxContext context) {
    super(context);
  }

  @LynxMethod
  public void availability(Callback callback) {
    int can = BiometricManager.from(mLynxContext).canAuthenticate(Authenticators.BIOMETRIC_STRONG);
    String status = statusOf(can);
    JavaOnlyMap result = new JavaOnlyMap();
    result.putString("type", status.equals("unavailable") ? "none" : sensorType());
    result.putString("status", status);
    result.putBoolean("deviceCredential", hasScreenLock());
    callback.invoke(result);
  }

  @LynxMethod
  public void authenticate(ReadableMap options, Callback callback) {
    String reason = options.getString("reason", "");
    String title = options.getString("title", "");
    String cancelLabel = options.getString("cancelLabel", "");
    boolean allowCredential = options.getBoolean("allowDeviceCredential", false);
    if (!PROMPTING.compareAndSet(false, true)) {
      answer(callback, "busy", "A biometrics prompt is already open.");
      return;
    }
    // BiometricPrompt adds a fragment, so it has to be made on the main thread.
    mainThread.post(() -> prompt(reason, title, cancelLabel, allowCredential, callback));
  }

  @Override
  public void destroy() {
    super.destroy();
    mainThread.post(() -> {
      if (openPrompt != null) openPrompt.cancelAuthentication();
    });
  }

  private void prompt(String reason, String title, String cancelLabel, boolean allowCredential,
      Callback callback) {
    FragmentActivity activity = findActivity(mLynxContext);
    if (activity == null) {
      finish(callback, "unavailable",
          "The activity that shows the Lynx page has to be a FragmentActivity, such as AppCompatActivity.");
      return;
    }
    // After onSaveInstanceState the library logs an error and never calls back.
    if (activity.isFinishing() || activity.getSupportFragmentManager().isStateSaved()) {
      finish(callback, "canceled", "The app isn't on screen.");
      return;
    }

    int allowed = Authenticators.BIOMETRIC_STRONG;
    if (allowCredential) {
      // Android 9 and 10 can't combine a strong biometric with the screen lock.
      allowed = Build.VERSION.SDK_INT == 28 || Build.VERSION.SDK_INT == 29
          ? Authenticators.BIOMETRIC_WEAK | Authenticators.DEVICE_CREDENTIAL
          : Authenticators.BIOMETRIC_STRONG | Authenticators.DEVICE_CREDENTIAL;
    }
    int can = BiometricManager.from(activity).canAuthenticate(allowed);
    if (!statusOf(can).equals("ready")) {
      finish(callback, statusOf(can), "BiometricManager.canAuthenticate() answered " + can + ".");
      return;
    }

    BiometricPrompt.PromptInfo.Builder info =
        new BiometricPrompt.PromptInfo.Builder()
            .setTitle(title.isEmpty() ? appName(activity) : title)
            .setDescription(reason)
            .setAllowedAuthenticators(allowed);
    // Required without the screen lock, and refused with it.
    if (!allowCredential) {
      info.setNegativeButtonText(
          cancelLabel.isEmpty() ? activity.getString(android.R.string.cancel) : cancelLabel);
    }

    openPrompt = new BiometricPrompt(activity, mainThread::post,
        new BiometricPrompt.AuthenticationCallback() {
          @Override
          public void onAuthenticationSucceeded(
              @NonNull BiometricPrompt.AuthenticationResult result) {
            finish(callback, "ok", null);
          }

          @Override
          public void onAuthenticationError(int code, @NonNull CharSequence message) {
            finish(callback, codeOf(code), message.toString());
          }
          // onAuthenticationFailed is one try that didn't match. The prompt stays open.
        });
    try {
      openPrompt.authenticate(info.build());
    } catch (RuntimeException e) {
      finish(callback, "failed", String.valueOf(e.getMessage()));
    }
  }

  private void finish(Callback callback, String code, @Nullable String message) {
    openPrompt = null;
    PROMPTING.set(false);
    answer(callback, code, message);
  }

  private static void answer(Callback callback, String code, @Nullable String message) {
    JavaOnlyMap result = new JavaOnlyMap();
    result.putString("code", code);
    if (message != null) result.putString("message", message);
    callback.invoke(result);
  }

  /** What BiometricManager.canAuthenticate() says, in the package's words. */
  private static String statusOf(int can) {
    switch (can) {
      case BiometricManager.BIOMETRIC_SUCCESS:
      case BiometricManager.BIOMETRIC_STATUS_UNKNOWN: // before Android 11: try, the prompt answers
        return "ready";
      case BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED:
        return "notEnrolled";
      default:
        return "unavailable";
    }
  }

  private static String codeOf(int error) {
    switch (error) {
      case BiometricPrompt.ERROR_USER_CANCELED:
      case BiometricPrompt.ERROR_NEGATIVE_BUTTON:
      case BiometricPrompt.ERROR_CANCELED:
      case BiometricPrompt.ERROR_TIMEOUT:
        return "canceled";
      case BiometricPrompt.ERROR_LOCKOUT:
      case BiometricPrompt.ERROR_LOCKOUT_PERMANENT:
        return "lockout";
      case BiometricPrompt.ERROR_NO_BIOMETRICS:
      case BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL:
        return "notEnrolled";
      case BiometricPrompt.ERROR_HW_NOT_PRESENT:
      case BiometricPrompt.ERROR_HW_UNAVAILABLE:
      case BiometricPrompt.ERROR_SECURITY_UPDATE_REQUIRED:
        return "unavailable";
      default:
        return "failed";
    }
  }

  /** Android doesn't say which sensor it will use, only which the phone has. */
  private String sensorType() {
    PackageManager features = mLynxContext.getPackageManager();
    if (features.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)) return "fingerprint";
    if (features.hasSystemFeature("android.hardware.biometrics.face")) return "face";
    if (features.hasSystemFeature("android.hardware.biometrics.iris")) return "iris";
    return "none";
  }

  private boolean hasScreenLock() {
    KeyguardManager keyguard =
        (KeyguardManager) mLynxContext.getSystemService(Context.KEYGUARD_SERVICE);
    return keyguard != null && keyguard.isDeviceSecure();
  }

  private static CharSequence appName(Context context) {
    return context.getApplicationInfo().loadLabel(context.getPackageManager());
  }

  @Nullable
  private static FragmentActivity findActivity(Context context) {
    Context current = context;
    while (current instanceof ContextWrapper) {
      if (current instanceof FragmentActivity) return (FragmentActivity) current;
      current = ((ContextWrapper) current).getBaseContext();
    }
    return null;
  }
}
