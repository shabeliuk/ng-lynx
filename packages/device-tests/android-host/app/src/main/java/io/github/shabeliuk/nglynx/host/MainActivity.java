// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.host;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import com.lynx.tasm.LynxView;
import com.lynx.tasm.LynxViewBuilder;
import com.lynx.tasm.TemplateData;
import java.util.HashMap;
import java.util.Map;

/**
 * Shows the bundle a {@code nglynx://open?url=<bundle>} link names. The bundle URL's query arrives
 * in the page as global props, as in Lynx Explorer.
 *
 * <p>An AppCompatActivity is a FragmentActivity, which BiometricPrompt needs.
 */
public final class MainActivity extends AppCompatActivity {
  private FrameLayout page;
  @Nullable private LynxView lynxView;

  @Override
  protected void onCreate(@Nullable Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    page = new FrameLayout(this);
    page.setFitsSystemWindows(true); // below the status bar, above the navigation bar
    setContentView(page);
    open(getIntent());
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    if (intent.getData() == null) return; // brought back to the front: keep the page
    setIntent(intent);
    open(intent);
  }

  @Override
  protected void onDestroy() {
    close();
    super.onDestroy();
  }

  private void open(Intent intent) {
    close();
    Uri link = intent.getData();
    String url = link == null ? null : link.getQueryParameter("url");
    if (url == null) {
      TextView hint = new TextView(this);
      hint.setText("ng-lynx host. Open nglynx://open?url=<bundle>");
      page.addView(hint);
      return;
    }
    lynxView = new LynxViewBuilder().setTemplateProvider(new HttpTemplateProvider()).build(this);
    page.addView(lynxView);
    Uri bundle = Uri.parse(url);
    Map<String, Object> globalProps = new HashMap<>();
    for (String name : bundle.getQueryParameterNames()) {
      globalProps.put(name, bundle.getQueryParameter(name));
    }
    lynxView.updateGlobalProps(TemplateData.fromMap(globalProps));
    lynxView.renderTemplateUrl(url, "");
  }

  private void close() {
    page.removeAllViews();
    if (lynxView != null) lynxView.destroy();
    lynxView = null;
  }
}
