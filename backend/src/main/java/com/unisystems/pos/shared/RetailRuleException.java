package com.unisystems.pos.shared;

import org.springframework.http.HttpStatus;

public class RetailRuleException extends RuntimeException {
    private final String code;
    private final HttpStatus status;

    public RetailRuleException(String code, String message, HttpStatus status) {
        super(message);
        this.code = code;
        this.status = status;
    }

    public static RetailRuleException badRequest(String code, String message) {
        return new RetailRuleException(code, message, HttpStatus.BAD_REQUEST);
    }

    public static RetailRuleException conflict(String code, String message) {
        return new RetailRuleException(code, message, HttpStatus.CONFLICT);
    }

    public static RetailRuleException forbidden(String code, String message) {
        return new RetailRuleException(code, message, HttpStatus.FORBIDDEN);
    }

    public static RetailRuleException notFound(String code, String message) {
        return new RetailRuleException(code, message, HttpStatus.NOT_FOUND);
    }

    public String getCode() {
        return code;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
