package kr.biblekang.loanrepay;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

// 앱 업데이트: 공개 저장소 main 의 releases/loan-repay-<버전>.apk 를 내려받아 설치 화면을 연다
@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {
    // 주소는 여기 고정 (JS 는 버전 숫자만 넘김 → 다른 APK 를 받을 수 없음)
    static final String APK_URL = "https://raw.githubusercontent.com/kang-labs/app_loan_repay/main/releases/loan-repay-%s.apk";

    @PluginMethod
    public void getVersion(PluginCall call) {
        try {
            Context ctx = getContext();
            JSObject r = new JSObject();
            r.put("version", ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void install(PluginCall call) {
        String version = call.getString("version", "");
        if (!version.matches("\\d+\\.\\d+\\.\\d+")) {
            call.reject("bad version");
            return;
        }
        Context ctx = getContext();
        // 안드로이드 8+: 이 앱의 "앱 설치 허용"이 꺼져 있으면 설정 화면을 연다
        if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) {
            ctx.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.reject("permission", "permission");
            return;
        }
        new Thread(() -> {
            File f = new File(ctx.getCacheDir(), "update.apk");
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(String.format(APK_URL, version)).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                try {
                    if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
                    try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(f)) {
                        byte[] b = new byte[65536];
                        int n;
                        while ((n = in.read(b)) > 0) out.write(b, 0, n);
                    }
                } finally {
                    c.disconnect();
                }
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", f);
                ctx.startActivity(new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
                call.resolve();
            } catch (Exception e) {
                f.delete();
                call.reject(e.getMessage(), "download");
            }
        }).start();
    }
}
