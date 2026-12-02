package com.pedronunesdev.MenteFinanceira.exception;

import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/*
 * Política de log:
 * - 5xx: ERROR com stack trace (é bug ou falha de infraestrutura e precisa ser investigado).
 * - 4xx: WARN em uma linha, sem stack trace (é o cliente errando, não o sistema quebrando).
 * - Nunca logar e-mail, senha ou valores enviados pelo cliente: só método, URI, status e a mensagem que nós escrevemos.
 */
@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    // Qualquer exceção não prevista: o cliente recebe uma mensagem genérica, o log recebe tudo
    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception ex, HttpServletRequest request) {
        log.error("Erro inesperado em {} {}", request.getMethod(), request.getRequestURI(), ex);
        return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
                "Erro interno no servidor, tente novamente mais tarde");
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ProblemDetail handleNotFound(ResourceNotFoundException ex, HttpServletRequest request) {
        logClientError(request, HttpStatus.NOT_FOUND, ex.getMessage());
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Recurso não encontrado");
        return problem;
    }

    @ExceptionHandler(WalletAlreadyExistsException.class)
    public final ProblemDetail handleWalletUserExistsException(WalletAlreadyExistsException ex, HttpServletRequest request){
        logClientError(request, HttpStatus.CONFLICT, ex.getMessage());
        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                ex.getMessage());
        problemDetail.setTitle("Usuário já tem uma carteira cadastrada");
        return problemDetail;
    }

    @ExceptionHandler(BusinessRuleException.class)
    public final ProblemDetail handleBusinessRuleException(BusinessRuleException ex, HttpServletRequest request){
        logClientError(request, HttpStatus.BAD_REQUEST, ex.getMessage());
        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                ex.getMessage());
        problemDetail.setTitle("Regra de negócio violada");
        return problemDetail;
    }

    // Loga só o tipo (BadCredentials, Disabled, Locked...): ajuda a notar tentativas repetidas sem expor o e-mail
    @ExceptionHandler(AuthenticationException.class)
    public ProblemDetail handleAuthentication(AuthenticationException ex, HttpServletRequest request){
        logClientError(request, HttpStatus.UNAUTHORIZED, ex.getClass().getSimpleName());
        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED,
                "Erro na autenticação do usuário");

        problemDetail.setTitle("Erro de autenticação e segurança");
        return problemDetail;
    }

    // A mensagem da exceção traz SQL e, no Postgres, o valor duplicado (ex.: o e-mail).
    // Por isso o log leva só o nome da constraint ou o tipo da causa.
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail handleDataIntegrityViolationException(DataIntegrityViolationException ex, HttpServletRequest request){
        String cause = (ex.getCause() instanceof ConstraintViolationException violation && violation.getConstraintName() != null)
                ? "constraint " + violation.getConstraintName()
                : ex.getMostSpecificCause().getClass().getSimpleName();
        logClientError(request, HttpStatus.CONFLICT, "violação de integridade (" + cause + ")");

        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "Não foi possível salvar: o registro conflita com outro existente");

        problemDetail.setTitle("Violação de regras nos dados");
        return problemDetail;
    }

    @ExceptionHandler(EmailAlreadyRegisteredException.class)
    public ProblemDetail handleEmailAlreadyRegisteredException(EmailAlreadyRegisteredException ex, HttpServletRequest request){
        logClientError(request, HttpStatus.CONFLICT, "e-mail já cadastrado");
        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "Este e-mail já está cadastrado");

        problemDetail.setTitle("Violação de regras nos dados");
        return problemDetail;
    }

    /*
     * Ponto único por onde passam os erros que o próprio Spring trata (@Valid, JSON malformado,
     * parâmetro faltando ou com tipo errado, método HTTP não suportado...).
     * Loga só a classe da exceção: a mensagem do MethodArgumentNotValidException, por exemplo,
     * inclui os valores rejeitados, o que poderia gravar uma senha no log.
     */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex, Object body, HttpHeaders headers,
                                                             HttpStatusCode statusCode, WebRequest request) {
        String uri = (request instanceof ServletWebRequest servletRequest)
                ? servletRequest.getRequest().getMethod() + " " + servletRequest.getRequest().getRequestURI()
                : request.getDescription(false);

        if (statusCode.is5xxServerError()) {
            log.error("Erro do framework em {} ({})", uri, statusCode.value(), ex);
        } else {
            log.warn("Requisição rejeitada em {} ({}): {}", uri, statusCode.value(), ex.getClass().getSimpleName());
        }
        return super.handleExceptionInternal(ex, body, headers, statusCode, request);
    }

    private void logClientError(HttpServletRequest request, HttpStatus status, String reason) {
        log.warn("Requisição rejeitada em {} {} ({}): {}",
                request.getMethod(), request.getRequestURI(), status.value(), reason);
    }
}
