package progresa.springboot_tfg.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.ArrayList;
import java.util.List;

@Configuration
@EnableWebSecurity

public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final JwtAuthEntryPoint jwtAuthEntryPoint;
    private final JwtAccessDeniedHandler jwtAccessDeniedHandler;
    private final LoginRateLimitFilter loginRateLimitFilter;

    @Value("${app.cors.extra-origins:}")
    private String extraCorsOrigins;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            JwtAuthEntryPoint jwtAuthEntryPoint,
            JwtAccessDeniedHandler jwtAccessDeniedHandler,
            LoginRateLimitFilter loginRateLimitFilter
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.jwtAuthEntryPoint = jwtAuthEntryPoint;
        this.jwtAccessDeniedHandler = jwtAccessDeniedHandler;
        this.loginRateLimitFilter = loginRateLimitFilter;
    }
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {

        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(jwtAuthEntryPoint)
                        .accessDeniedHandler(jwtAccessDeniedHandler)
                )
                .authorizeHttpRequests(auth -> auth

                        .requestMatchers("/", "/ping").permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").hasAuthority("ROLE_ADMIN")
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers("/uploads/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/wallet/logo.png").permitAll()
                        .requestMatchers("/api/wallet/**").hasAuthority("ROLE_USER")

                        .requestMatchers(HttpMethod.GET, "/api/usuarios").hasAuthority("ROLE_ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/usuarios/identificar-qr").hasAuthority("ROLE_RESTAURANT")
                        .requestMatchers("/api/usuarios/**").hasAuthority("ROLE_USER")

                        .requestMatchers("/api/movimientos/**").hasAuthority("ROLE_USER")
                        .requestMatchers(HttpMethod.GET, "/api/puntos/**").hasAuthority("ROLE_USER")
                        .requestMatchers(HttpMethod.POST, "/api/puntos/sorpresa", "/api/puntos/*/pasaporte/reclamar").hasAuthority("ROLE_USER")
                        .requestMatchers(HttpMethod.POST, "/api/puntos").hasAuthority("ROLE_RESTAURANT")

                        .requestMatchers("/api/reservas/mias", "/api/reservas/*/cancelar").hasAuthority("ROLE_USER")
                        .requestMatchers(HttpMethod.POST, "/api/reservas").hasAuthority("ROLE_USER")
                        .requestMatchers("/api/reservas/restaurante", "/api/reservas/*/estado").hasAuthority("ROLE_RESTAURANT")
                        .requestMatchers("/api/favoritos/**").hasAuthority("ROLE_USER")

                        .requestMatchers(HttpMethod.GET, "/api/recompensas/**").hasAuthority("ROLE_USER")
                        .requestMatchers(HttpMethod.POST, "/api/recompensas/*/canjear").hasAuthority("ROLE_USER")
                        .requestMatchers("/api/recompensas/**").hasAuthority("ROLE_ADMIN")

                        // Top fans muestra nombres/visitas de clientes reales: requiere sesión
                        // aunque el resto de /api/restaurantes/** sea público (modo invitado).
                        .requestMatchers(HttpMethod.GET, "/api/restaurantes/*/top-fans").authenticated()

                        // Ver catálogo de locales y promos: público (modo invitado).
                        // Es información de catálogo, sin datos personales.
                        .requestMatchers(HttpMethod.GET, "/api/restaurantes/**", "/api/promociones/**").permitAll()
                        .requestMatchers("/api/restaurantes/**").hasAuthority("ROLE_RESTAURANT")

                        .requestMatchers("/api/promociones/**").hasAuthority("ROLE_RESTAURANT")
                        .requestMatchers(HttpMethod.POST, "/api/canjes").hasAuthority("ROLE_USER")
                        .requestMatchers("/api/compras/**").hasAuthority("ROLE_RESTAURANT")

                        .requestMatchers("/api/admin/**").hasAuthority("ROLE_ADMIN")







                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(loginRateLimitFilter, JwtAuthenticationFilter.class);

        return http.build();
    }


    @Bean
    public BCryptPasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        List<String> origins = new ArrayList<>(List.of(
                "http://localhost:4200",
                "http://127.0.0.1:4200",
                "http://localhost:8100",
                "http://127.0.0.1:8100",
                "capacitor://localhost",
                "ionic://localhost",
                // WebView de Capacitor en Android usa https://localhost como origen
                "https://localhost",
                "http://localhost"
        ));
        if (extraCorsOrigins != null && !extraCorsOrigins.isBlank()) {
            for (String origin : extraCorsOrigins.split(",")) {
                String trimmed = origin.trim();
                if (!trimmed.isEmpty()) {
                    origins.add(trimmed);
                }
            }
        }

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(origins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"));
        configuration.setExposedHeaders(List.of("Authorization"));
        configuration.setAllowCredentials(false);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
