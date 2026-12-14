package kr.biblekang.loanrepay;

import static androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK;
import static androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// 금액 보기 전 본인 확인: 지문·얼굴, 없으면 화면 잠금 PIN·패턴
@CapacitorPlugin(name = "Auth")
public class AuthPlugin extends Plugin {
    static final int KINDS = BIOMETRIC_WEAK | DEVICE_CREDENTIAL;

    @PluginMethod
    public void unlock(PluginCall call) {
        // 화면 잠금이 아예 없는 폰은 막을 수단이 없으니 그냥 통과
        if (BiometricManager.from(getContext()).canAuthenticate(KINDS) != BiometricManager.BIOMETRIC_SUCCESS) {
            call.resolve();
            return;
        }
        getActivity().runOnUiThread(() -> new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()),
            new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                    call.resolve();
                }

                @Override
                public void onAuthenticationError(int code, @NonNull CharSequence msg) {
                    call.reject(msg.toString(), "cancel"); // 취소·실패 횟수 초과
                }
            }).authenticate(new BiometricPrompt.PromptInfo.Builder()
                .setTitle(call.getString("title", ""))
                .setAllowedAuthenticators(KINDS)
                .build()));
    }
}
