// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.securestorage;

import android.content.Context;
import android.content.ContextWrapper;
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
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/** The Android half of {@code LynxSecureStorage} (src/secure-storage.ts). */
@LynxNativeModule(name = "NgLynxSecureStorage")
public final class NgLynxSecureStorageModule extends LynxContextModule {
  // One thread for the whole app: it keeps calls in order, off Lynx's JavaScript thread. Nothing on
  // it waits for the person.
  private static final ExecutorService WORK = Executors.newSingleThreadExecutor();
  // One prompt at a time, in the whole app.
  private static final AtomicBoolean PROMPTING = new AtomicBoolean(false);

  private final Handler mainThread = new Handler(Looper.getMainLooper());
  private final SecureStore store;
  // The open prompt, so closing the page closes it. Main thread only.
  @Nullable private BiometricPrompt openPrompt;

  public NgLynxSecureStorageModule(LynxContext context) {
    super(context);
    store = new SecureStore(context.getApplicationContext());
  }

  @LynxMethod
  public void getItem(ReadableMap options, Callback callback) {
    String key = options.getString("key");
    String reason = options.getString("reason", "");
    String title = options.getString("title", "");
    String cancelLabel = options.getString("cancelLabel", "");
    run(callback, () -> {
      SecureStore.Found found = store.get(key);
      if (found.locked == null) {
        answerValue(callback, found.value);
      } else if (reason.isEmpty()) {
        answer(callback, "needsReason", null);
      } else if (!PROMPTING.compareAndSet(false, true)) {
        answer(callback, "busy", "A secure storage prompt is already open.");
      } else {
        // BiometricPrompt adds a fragment, so it has to be made on the main thread.
        mainThread.post(() -> prompt(found.locked, reason, title, cancelLabel, callback));
      }
    });
  }

  @LynxMethod
  public void setItem(ReadableMap options, Callback callback) {
    String key = options.getString("key");
    String value = options.getString("value");
    boolean requireBiometrics = options.getBoolean("requireBiometrics", false);
    run(callback, () -> {
      if (requireBiometrics) {
        int can = BiometricManager.from(mLynxContext).canAuthenticate(Authenticators.BIOMETRIC_STRONG);
        if (!statusOf(can).equals("ok")) {
          answer(callback, statusOf(can), "BiometricManager.canAuthenticate() answered " + can + ".");
          return;
        }
        store.setProtected(key, value);
      } else {
        store.setPlain(key, value);
      }
      answer(callback, "ok", null);
    });
  }

  @LynxMethod
  public void hasItem(ReadableMap options, Callback callback) {
    String key = options.getString("key");
    run(callback, () -> {
      JavaOnlyMap result = new JavaOnlyMap();
      result.putBoolean("found", store.has(key));
      result.putString("code", "ok");
      callback.invoke(result);
    });
  }

  @LynxMethod
  public void removeItem(ReadableMap options, Callback callback) {
    String key = options.getString("key");
    run(callback, () -> {
      store.remove(key);
      answer(callback, "ok", null);
    });
  }

  @LynxMethod
  public void clear(Callback callback) {
    run(callback, () -> {
      store.clear();
      answer(callback, "ok", null);
    });
  }

  @Override
  public void destroy() {
    super.destroy();
    mainThread.post(() -> {
      if (openPrompt != null) openPrompt.cancelAuthentication();
    });
  }

  private void prompt(SecureStore.Locked locked, String reason, String title, String cancelLabel,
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
    BiometricPrompt.PromptInfo info =
        new BiometricPrompt.PromptInfo.Builder()
            .setTitle(title.isEmpty() ? appName(activity) : title)
            .setDescription(reason)
            .setAllowedAuthenticators(Authenticators.BIOMETRIC_STRONG)
            .setNegativeButtonText(
                cancelLabel.isEmpty() ? activity.getString(android.R.string.cancel) : cancelLabel)
            .build();

    openPrompt = new BiometricPrompt(activity, mainThread::post,
        new BiometricPrompt.AuthenticationCallback() {
          @Override
          public void onAuthenticationSucceeded(
              @NonNull BiometricPrompt.AuthenticationResult result) {
            close();
            // The person unlocked the cipher in `locked`, for this one use.
            run(callback, () -> answerValue(callback, locked.open()));
          }

          @Override
          public void onAuthenticationError(int code, @NonNull CharSequence message) {
            finish(callback, codeOf(code), message.toString());
          }
          // onAuthenticationFailed is one try that didn't match. The prompt stays open.
        });
    try {
      openPrompt.authenticate(info, new BiometricPrompt.CryptoObject(locked.cipher));
    } catch (RuntimeException e) {
      finish(callback, "failed", String.valueOf(e.getMessage()));
    }
  }

  private void finish(Callback callback, String code, String message) {
    close();
    answer(callback, code, message);
  }

  private void close() {
    openPrompt = null;
    PROMPTING.set(false);
  }

  private interface Work {
    void run() throws Exception;
  }

  /** On the worker thread, with whatever goes wrong as the answer. */
  private static void run(Callback callback, Work work) {
    WORK.execute(() -> {
      try {
        work.run();
      } catch (Exception e) {
        answer(callback, "failed", e.toString());
      }
    });
  }

  private static void answerValue(Callback callback, @Nullable String value) {
    JavaOnlyMap result = new JavaOnlyMap();
    result.putString("code", "ok");
    if (value != null) result.putString("value", value);
    callback.invoke(result);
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
      case BiometricManager.BIOMETRIC_STATUS_UNKNOWN: // before Android 11: the Keystore answers
        return "ok";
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
        return "notEnrolled";
      case BiometricPrompt.ERROR_HW_NOT_PRESENT:
      case BiometricPrompt.ERROR_HW_UNAVAILABLE:
      case BiometricPrompt.ERROR_SECURITY_UPDATE_REQUIRED:
        return "unavailable";
      default:
        return "failed";
    }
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
