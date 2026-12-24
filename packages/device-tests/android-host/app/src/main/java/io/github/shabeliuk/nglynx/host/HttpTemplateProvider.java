// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.host;

import android.os.Handler;
import android.os.Looper;
import androidx.annotation.NonNull;
import com.lynx.tasm.provider.AbsTemplateProvider;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Fetches a bundle over HTTP. */
final class HttpTemplateProvider extends AbsTemplateProvider {
  private final Handler mainThread = new Handler(Looper.getMainLooper());

  @Override
  public void loadTemplate(@NonNull String url, Callback callback) {
    new Thread(() -> {
      try {
        byte[] bundle = fetch(url);
        mainThread.post(() -> callback.onSuccess(bundle));
      } catch (IOException e) {
        mainThread.post(() -> callback.onFailed(url + ": " + e));
      }
    }).start();
  }

  private static byte[] fetch(String url) throws IOException {
    HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
    connection.setConnectTimeout(10_000);
    connection.setReadTimeout(30_000);
    try {
      int status = connection.getResponseCode();
      if (status != HttpURLConnection.HTTP_OK) throw new IOException("HTTP " + status);
      try (InputStream in = connection.getInputStream()) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] chunk = new byte[64 * 1024];
        for (int n = in.read(chunk); n != -1; n = in.read(chunk)) out.write(chunk, 0, n);
        return out.toByteArray();
      }
    } finally {
      connection.disconnect();
    }
  }
}
