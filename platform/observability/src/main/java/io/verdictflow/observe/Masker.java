package io.verdictflow.observe;

import java.util.List;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Masks card numbers and personal data in free text: the masks of configs/observability/logging.yaml, in the same order.
 *
 * <p>The services do not log such data; this is the net below. It errs towards masking: an 11-digit id that looks like a
 * Nigerian phone number is masked too. A number is only taken for a card when its check digit fits, and for a BVN, NIN or
 * account number after that word, because those have no check digit that can be verified here.
 */
public final class Masker {

    /** One mask: where to look, an optional check of the found digits, and the replacement ($1 refers to group 1). */
    public record Mask(String id, Pattern pattern, Predicate<String> check, String replacement) {}

    private static final String OCTET = "(?:25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])";

    /** What may stand between the word and its number. */
    private static final String AFTER = "\\b[ .:=#-]{0,4}(?:no|number)?[ .:=#-]{0,4}";

    private static final List<Mask> MASKS = List.of(
            new Mask("card-number", Pattern.compile("(?<![0-9])[0-9](?:[ -]?[0-9]){12,18}(?![0-9])"), Masker::luhn, "[card]"),
            new Mask("national-id", Pattern.compile("(?i)\\b(bvn|nin)" + AFTER + "[0-9]{11}(?![0-9])"), s -> true, "$1 [national-id]"),
            new Mask("account", Pattern.compile("(?i)\\b(account|acct|nuban)" + AFTER + "[0-9]{10}(?![0-9])"), s -> true, "$1 [account]"),
            new Mask("email", Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}"), s -> true, "[email]"),
            new Mask("phone", Pattern.compile("(?<![0-9])(?:\\+?234[ -]?|0)[789][01][0-9][ -]?[0-9]{3}[ -]?[0-9]{4}(?![0-9])"), s -> true, "[phone]"),
            new Mask("token", Pattern.compile("(?:eyJ[A-Za-z0-9_-]{5,}\\.[A-Za-z0-9_-]{5,}\\.[A-Za-z0-9_-]*|(?i:bearer)\\s+[A-Za-z0-9._~+/-]{10,}=*)"), s -> true, "[token]"),
            new Mask("secret", Pattern.compile("(?i)\\b(password|passwd|secret|api[_-]?key|private[_-]?key)\\s*[=:]\\s*[^\\s,;]+"), s -> true, "$1=[secret]"),
            new Mask("ipv4", Pattern.compile("(?<![0-9.])(" + OCTET + "\\." + OCTET + "\\." + OCTET + ")\\." + OCTET + "(?![0-9.])"), s -> true, "$1.0"));

    private Masker() {}

    public static List<String> ids() {
        return MASKS.stream().map(Mask::id).toList();
    }

    public static String mask(String text) {
        if (text == null || text.isEmpty()) {
            return text;
        }
        String out = text;
        for (Mask m : MASKS) {
            out = apply(m, out);
        }
        return out;
    }

    private static String apply(Mask m, String text) {
        Matcher matcher = m.pattern().matcher(text);
        if (!matcher.find()) {
            return text;
        }
        StringBuilder out = new StringBuilder(text.length());
        do {
            String found = matcher.group();
            String digits = found.replaceAll("[^0-9]", "");
            matcher.appendReplacement(out, m.check().test(digits) ? m.replacement() : Matcher.quoteReplacement(found));
        } while (matcher.find());
        matcher.appendTail(out);
        return out.toString();
    }

    static boolean luhn(String digits) {
        int sum = 0;
        for (int i = 0; i < digits.length(); i++) {
            int d = digits.charAt(digits.length() - 1 - i) - '0';
            if (i % 2 == 1) {
                d *= 2;
                if (d > 9) {
                    d -= 9;
                }
            }
            sum += d;
        }
        return sum % 10 == 0;
    }
}
