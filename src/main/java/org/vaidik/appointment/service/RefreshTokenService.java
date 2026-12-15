package org.vaidik.appointment.service;

import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.vaidik.appointment.entity.RefreshToken;
import org.vaidik.appointment.entity.User;
import org.vaidik.appointment.repository.RefreshTokenRepository;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    @Value("${jwt.refresh-expiration}") // e.g. 604800000 = 7 days in ms
    private long refreshExpiration;

    @Value("${app.cookie.secure:true}")
    private boolean cookieSecure;

    @Value("${app.cookie.same-site:None}")
    private String cookieSameSite;

    private final RefreshTokenRepository refreshTokenRepository;

    public void setRefreshTokenCookie(HttpServletResponse response, String token) {
        long maxAgeSeconds = Math.max(1L, refreshExpiration / 1000L);
        ResponseCookie cookie = ResponseCookie.from("refreshToken", token)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(resolveSameSite())
                .path("/")
                .maxAge(maxAgeSeconds)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    public void clearRefreshTokenCookie(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from("refreshToken", "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(resolveSameSite())
                .path("/")
                .maxAge(0)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String resolveSameSite() {
        // Browsers reject SameSite=None cookies if Secure is false (e.g. local HTTP).
        if (!cookieSecure && "None".equalsIgnoreCase(cookieSameSite)) {
            return "Lax";
        }
        return (cookieSameSite == null || cookieSameSite.isBlank()) ? "Lax" : cookieSameSite;
    }

    @Transactional
    public RefreshToken createRefreshToken(User user) {
        // Delete any existing refresh token for this user (one token per user) to avoid theft of Refresh token
        refreshTokenRepository.deleteByUser(user);
        refreshTokenRepository.flush();

        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .token(UUID.randomUUID().toString())
                .expiryDate(Instant.now().plusMillis(refreshExpiration))
                .build();

        return refreshTokenRepository.save(refreshToken);
    }

    public RefreshToken verifyExpiration(RefreshToken token) {
        if (token.getExpiryDate().isBefore(Instant.now())) {
            refreshTokenRepository.delete(token);
            throw new RuntimeException("Refresh token expired. Please login again.");
        }
        return token;
    }

    public RefreshToken findByToken(String token) {
        return refreshTokenRepository.findByToken(token)
                .orElseThrow(() -> new RuntimeException("Invalid refresh token"));
    }

    @Transactional
    public void deleteByUser(User user) {
        refreshTokenRepository.deleteByUser(user);
    }

    /**
     * Rotate: validate the old token, delete it, issue a brand-new one.
     * Call this from AuthService on every /refresh request.
     */
    @Transactional
    public RefreshToken rotateRefreshToken(String oldTokenValue) {
        RefreshToken oldToken = findByToken(oldTokenValue);   // throws if not found
        verifyExpiration(oldToken);                            // throws if expired

        User user = oldToken.getUser();

        refreshTokenRepository.delete(oldToken);              // invalidate old token immediately
        refreshTokenRepository.flush();                       // ensure delete hits DB before insert

        // Issue a fresh token for the same user
        RefreshToken newToken = RefreshToken.builder()
                .user(user)
                .token(UUID.randomUUID().toString())
                .expiryDate(Instant.now().plusMillis(refreshExpiration))
                .build();

        return refreshTokenRepository.save(newToken);
    }
}