package progresa.springboot_tfg.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import progresa.springboot_tfg.dao.RestauranteDAO;
import progresa.springboot_tfg.service.RestauranteService;

import java.io.IOException;
import java.util.List;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final RestauranteDAO restauranteDAO;

    public JwtAuthenticationFilter(JwtUtil jwtUtil, RestauranteDAO restauranteDAO) {
        this.jwtUtil = jwtUtil;
        this.restauranteDAO = restauranteDAO;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {



        String authHeader = request.getHeader("Authorization");

        // El pase de Wallet se abre como enlace directo en Safari (un enlace
        // no puede llevar cabeceras), y el stream SSE de puntos (EventSource
        // tampoco puede mandar cabeceras), así que para esas únicas rutas se
        // acepta el JWT también como parámetro ?token=. Resto: solo cabecera.
        String token = null;
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7);
        } else if (authHeader == null && (request.getRequestURI().startsWith("/api/wallet/")
                || (request.getRequestURI().startsWith("/api/puntos/") && request.getRequestURI().endsWith("/stream")))) {
            token = request.getParameter("token");
        }

        if (token != null) {


            try {
                Claims claims = jwtUtil.getClaims(token);

                String email = claims.getSubject();
                String role = claims.get("role", String.class); // ROLE_USER / ROLE_RESTAURANT

                // Un restaurante pendiente de aprobación, desactivado o eliminado no opera
                // aunque conserve un token emitido antes (el token dura 10 h).
                if ("ROLE_RESTAURANT".equals(role) && restauranteDAO.findByEmail(email)
                        .filter(RestauranteService::estaOperativo).isEmpty()) {
                    SecurityContextHolder.clearContext();
                    filterChain.doFilter(request, response);
                    return;
                }


                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(
                                email,
                                null,
                                List.of(new SimpleGrantedAuthority(role))
                        );

                SecurityContextHolder.getContext().setAuthentication(authentication);

            } catch (Exception e) {
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }
}
