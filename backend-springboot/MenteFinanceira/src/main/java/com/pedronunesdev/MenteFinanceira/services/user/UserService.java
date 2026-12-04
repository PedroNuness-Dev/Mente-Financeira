package com.pedronunesdev.MenteFinanceira.services.user;

import com.pedronunesdev.MenteFinanceira.domain.role.Role;
import com.pedronunesdev.MenteFinanceira.domain.user.User;
import com.pedronunesdev.MenteFinanceira.dto.user.*;
import com.pedronunesdev.MenteFinanceira.enums.role.RoleType;
import com.pedronunesdev.MenteFinanceira.exception.BusinessRuleException;
import com.pedronunesdev.MenteFinanceira.exception.EmailAlreadyRegisteredException;
import com.pedronunesdev.MenteFinanceira.repositories.role.RoleRepository;
import com.pedronunesdev.MenteFinanceira.repositories.user.UserRepository;
import com.pedronunesdev.MenteFinanceira.services.auth.AuthenticationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final AuthenticationService authenticationService;
    private final BCryptPasswordEncoder bCryptPasswordEncoder;

    @Transactional
    public UserResponse registerUser(UserRequest request){

        if (userRepository.findByEmail(request.email()).isPresent()) throw new EmailAlreadyRegisteredException("Erro ao registrar o usuário");

        log.info("Starting user registration...");

        Role userRole = roleRepository.findByName(RoleType.ROLE_USER)
                .orElseThrow(() -> new IllegalStateException("Role not found"));

        User userToSave = User.builder()
                .name(request.name())
                .email(request.email())
                .password(bCryptPasswordEncoder.encode(request.password()))
                .build();

        //Sets the Role collection for a default user
        userToSave.setRoles(Set.of(userRole));

        userRepository.save(userToSave);

        log.info("User saved successfully, with ID: [{}]", userToSave.getId());

        return new UserResponse(
                userToSave.getId(),
                userToSave.getName(),
                userToSave.getEmail(),
                userToSave.getCreationDate(),
                userToSave.getUpdateDate()
        );
    }

    public UserResponse findUserProfile(){

        log.info("Retrieving authenticated user profile");

        User userAuthenticated = authenticationService.getAuthenticatedUser();

        return new UserResponse(
            userAuthenticated.getId(),
            userAuthenticated.getName(),
            userAuthenticated.getEmail(),
            userAuthenticated.getCreationDate(),
            userAuthenticated.getUpdateDate()
        );
    }

    @Transactional
    public UserResponse updateUserEmail(UserUpdateEmailRequest userUpdateEmailRequest){

        if (userRepository.findByEmail(userUpdateEmailRequest.email()).isPresent()){
            throw new EmailAlreadyRegisteredException("O usuário não pode atualizar o email para um já cadastrado");
        }

        User user = authenticationService.getAuthenticatedUser();

        String passwordVerify = userUpdateEmailRequest.password();

        String passwordUserAuthenticate = user.getPassword();

        if (verifyMatchPasswords(passwordVerify,passwordUserAuthenticate)){
            user.setEmail(userUpdateEmailRequest.email());
            User userUpdated = userRepository.save(user);
            return new UserResponse(
                    userUpdated.getId(),
                    userUpdated.getName(),
                    userUpdated.getEmail(),
                    userUpdated.getCreationDate(),
                    userUpdated.getUpdateDate()
            );
        }
        else throw new BusinessRuleException("Erro ao atualizar email do usuário, senha inválida ou incorreta");
    }

    @Transactional
    public UserResponse updateUserName(UserUpdateNameRequest userUpdateNameRequest){

        User user = authenticationService.getAuthenticatedUser();

        String passwordVerify = userUpdateNameRequest.password();

        String passwordUserAuthenticate = user.getPassword();

        if (verifyMatchPasswords(passwordVerify,passwordUserAuthenticate)){
            user.setName(userUpdateNameRequest.name());
            User userUpdated = userRepository.save(user);
            return new UserResponse(
                    userUpdated.getId(),
                    userUpdated.getName(),
                    userUpdated.getEmail(),
                    userUpdated.getCreationDate(),
                    userUpdated.getUpdateDate()
            );
        }
        else throw new BusinessRuleException("Erro ao atualizar nome do usuário, senha inválida ou incorreta");
    }

    @Transactional
    public UserResponse updateUserPassword(UserUpdatePasswordRequest userUpdatePasswordRequest){

        User user = authenticationService.getAuthenticatedUser();

        String currentPasswordVerify = userUpdatePasswordRequest.currentPassword();

        String newPasswordVerify = userUpdatePasswordRequest.newPassword();

        String passwordUserAuthenticate = user.getPassword();

        if (verifyMatchPasswords(currentPasswordVerify, passwordUserAuthenticate)){

            if (verifyMatchPasswords(newPasswordVerify, passwordUserAuthenticate)){
                throw new BusinessRuleException("O usuário não pode atualizar a senha para uma já cadastrada");
            }

            String newPasswordCrypt = bCryptPasswordEncoder.encode(newPasswordVerify);

            user.setPassword(newPasswordCrypt);

            User userUpdated = userRepository.save(user);
            return new UserResponse(
                    userUpdated.getId(),
                    userUpdated.getName(),
                    userUpdated.getEmail(),
                    userUpdated.getCreationDate(),
                    userUpdated.getUpdateDate()
            );
        }
        else throw new BusinessRuleException("Erro ao atualizar senha do usuário, senha atual inválida ou incorreta");
    }

    @Transactional
    public void delete(UserDeleteRequest userDeleteRequest){

        User user = authenticationService.getAuthenticatedUser();

        String passwordVerify = userDeleteRequest.password();

        String passwordUserAuthenticate = user.getPassword();

        if (verifyMatchPasswords(passwordVerify,passwordUserAuthenticate)){
            userRepository.delete(user);
            log.info("Usuário {} deletado com sucesso", user.getId());
        }
        else throw new BusinessRuleException("Senha inválida ou incorreta");
    }

    private boolean verifyMatchPasswords(String password1, String password2){
        return bCryptPasswordEncoder.matches(password1,password2);
    }
}