import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError, zodDetails } from "../lib/http.js";
import { config } from "../config.js";

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: `Ruta no encontrada: ${req.method} ${req.path}` },
  });
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Revisa los campos marcados",
        details: zodDetails(error),
      },
    });
    return;
  }

  const pgError = error as { code?: string; constraint?: string; detail?: string };
  if (pgError?.code === "23505") {
    res.status(409).json({
      error: {
        code: "CONFLICT",
        message: "Ya existe un registro con esos datos",
        details: pgError.constraint ? [{ field: pgError.constraint, message: "Valor duplicado" }] : [],
      },
    });
    return;
  }

  if (pgError?.code === "23503") {
    res.status(409).json({
      error: {
        code: "CONFLICT",
        message: "El registro está en uso y no se puede modificar de esa forma",
      },
    });
    return;
  }

  if (!config.isTest) {
    console.error(error);
  }

  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Ocurrió un error inesperado" },
  });
};
