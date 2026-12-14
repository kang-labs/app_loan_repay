package kr.biblekang.loanrepay;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkUpdaterPlugin.class); // 앱 업데이트
        super.onCreate(savedInstanceState);
    }
}
