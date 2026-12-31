package com.kenny.sparkdeck;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** Hears from Android about an update: it wants you to confirm, it failed, or it's installed. */
public final class UpdateReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) {
            new java.io.File(c.getCacheDir(), "update.apk").delete();
            WorkService.updated(c, Updater.installed(c));
            return;
        }
        if (!"answer".equals(i.getAction())) return;
        int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
            try {
                if (ask != null) c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (RuntimeException e) {
                Updater.answered(PackageInstaller.STATUS_FAILURE, "Android's question couldn't be opened");
            }
            return;
        }
        Updater.answered(status, i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
    }
}
