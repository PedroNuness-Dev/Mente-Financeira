package com.pedronunesdev.MenteFinanceira.controllers.user;

import com.pedronunesdev.MenteFinanceira.dto.user.*;
import com.pedronunesdev.MenteFinanceira.services.user.UserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@Tag(name = "User Controller", description = "Responsible for all actions directly related to the user")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @PostMapping
    public ResponseEntity<UserResponse> registerUser(@RequestBody @Valid UserRequest request){

        UserResponse response = userService.registerUser(request);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> findUserProfile(){

        UserResponse userProfile = userService.findUserProfile();

        return ResponseEntity.ok(userProfile);
    }

    @PutMapping("/email/me")
    public ResponseEntity<UserResponse> updateUserEmail(@RequestBody @Valid UserUpdateEmailRequest userUpdateEmailRequest){

        UserResponse userResponse = userService.updateUserEmail(userUpdateEmailRequest);

        return ResponseEntity.ok(userResponse);
    }

    @PutMapping("/name/me")
    public ResponseEntity<UserResponse> updateUserName(@RequestBody @Valid UserUpdateNameRequest userUpdateNameRequest){

        UserResponse userResponse = userService.updateUserName(userUpdateNameRequest);

        return ResponseEntity.ok(userResponse);
    }

    @PutMapping("/password/me")
    public ResponseEntity<UserResponse> updateUserPassword(@RequestBody @Valid UserUpdatePasswordRequest userUpdatePasswordRequest){

        UserResponse userResponse = userService.updateUserPassword(userUpdatePasswordRequest);

        return ResponseEntity.ok(userResponse);
    }

    @DeleteMapping("/me")
    public ResponseEntity<Void> delete(@RequestBody @Valid UserDeleteRequest userDeleteRequest){
        userService.delete(userDeleteRequest);
        return ResponseEntity.noContent().build();
    }
}