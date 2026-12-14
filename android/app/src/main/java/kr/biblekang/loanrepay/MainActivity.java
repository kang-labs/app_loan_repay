package kr.biblekang.loanrepay;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkUpdaterPlugin.class); // 앱 업데이트
        registerPlugin(AuthPlugin.class); // 금액 보기 본인 확인
        super.onCreate(savedInstanceState);
    }
}
