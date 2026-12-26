// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.host;

import android.app.Application;
import com.lynx.service.http.LynxHttpService;
import com.lynx.service.log.LynxLogService;
import com.lynx.tasm.LynxEnv;
import com.lynx.tasm.service.LynxServiceCenter;

public final class HostApplication extends Application {
  @Override
  public void onCreate() {
    super.onCreate();
    LynxServiceCenter.inst().registerService(LynxLogService.INSTANCE);
    LynxServiceCenter.inst().registerService(LynxHttpService.INSTANCE);
    // Also registers what Autolink linked: nothing here names a package.
    LynxEnv.inst().init(this, null, null, null);
  }
}
