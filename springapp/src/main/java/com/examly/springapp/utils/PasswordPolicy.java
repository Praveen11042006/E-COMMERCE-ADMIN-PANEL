package com.examly.springapp.utils;

import java.util.regex.Pattern;

/**
 * The application password policy, in one place (Phase 23-B).
 *
 * <p>Must stay identical to the policy enforced by
 * {@code AuthenticationController#registerUser} and the React registration
 * form: at least 8 printable ASCII characters with a lowercase letter, an
 * uppercase letter, a digit and a non-alphanumeric character. Any printable
 * special character is accepted; whitespace, control and non-ASCII characters
 * are refused.
 */
public final class PasswordPolicy {

    private static final Pattern PATTERN =
            Pattern.compile("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9])[!-~]{8,}$");

    private PasswordPolicy() {
    }

    public static boolean isValid(String password) {
        return password != null && PATTERN.matcher(password).matches();
    }

    public static void requireValid(String password) {
        if (!isValid(password)) {
            throw new IllegalStateException(
                    "Password must be at least 8 characters and include uppercase, lowercase, "
                            + "a digit and a special character");
        }
    }
}
