package com.pedronunesdev.MenteFinanceira.services.user;

import com.pedronunesdev.MenteFinanceira.domain.role.Role;
import com.pedronunesdev.MenteFinanceira.domain.user.User;
import com.pedronunesdev.MenteFinanceira.dto.user.UserRequest;
import com.pedronunesdev.MenteFinanceira.dto.user.UserResponse;
import com.pedronunesdev.MenteFinanceira.enums.role.RoleType;
import com.pedronunesdev.MenteFinanceira.exception.EmailAlreadyRegisteredException;
import com.pedronunesdev.MenteFinanceira.repositories.role.RoleRepository;
import com.pedronunesdev.MenteFinanceira.repositories.user.UserRepository;
import com.pedronunesdev.MenteFinanceira.services.auth.AuthenticationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    private static final String EMAIL = "pedro@exemplo.com";

    @Mock
    private UserRepository userRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private AuthenticationService authenticationService;
    @Mock
    private BCryptPasswordEncoder bCryptPasswordEncoder;
    @InjectMocks
    private UserService userService;

    private static UserRequest request() {
        return new UserRequest("Pedro", EMAIL, "senhaForte123");
    }

    @Nested
    @DisplayName("Cadastro de usuário")
    class RegisterUser {

        @Test
        @DisplayName("Deve salvar o usuário com a senha criptografada e a role padrão")
        void shouldSaveUserWithEncodedPasswordAndDefaultRole() {
            Role userRole = Role.builder().id(1L).name(RoleType.ROLE_USER).build();

            when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());
            when(roleRepository.findByName(RoleType.ROLE_USER)).thenReturn(Optional.of(userRole));
            when(bCryptPasswordEncoder.encode("senhaForte123")).thenReturn("hash-bcrypt");

            UserResponse response = userService.registerUser(request());

            ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
            verify(userRepository).save(captor.capture());
            User saved = captor.getValue();

            assertThat(saved.getName()).isEqualTo("Pedro");
            assertThat(saved.getEmail()).isEqualTo(EMAIL);
            assertThat(saved.getPassword()).isEqualTo("hash-bcrypt");
            assertThat(saved.getRoles()).containsExactly(userRole);

            assertThat(response.email()).isEqualTo(EMAIL);
        }

        @Test
        @DisplayName("Com e-mail já cadastrado, deve lançar EmailAlreadyRegisteredException sem salvar")
        void shouldRejectAlreadyRegisteredEmail() {
            when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(User.builder().id(1L).email(EMAIL).build()));

            assertThatThrownBy(() -> userService.registerUser(request()))
                    .isInstanceOf(EmailAlreadyRegisteredException.class);

            verify(userRepository, never()).save(any());
            verifyNoInteractions(roleRepository, bCryptPasswordEncoder);
        }

        @Test
        @DisplayName("Sem a role padrão no banco, deve lançar IllegalStateException (vira 500) sem salvar")
        void shouldFailWhenDefaultRoleIsMissing() {
            when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());
            when(roleRepository.findByName(RoleType.ROLE_USER)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> userService.registerUser(request()))
                    .isInstanceOf(IllegalStateException.class);

            verify(userRepository, never()).save(any());
        }
    }
}
