import { Request, Response, NextFunction } from 'express';
import * as authService from '../services/authService';
import { AuthRequest } from '../types';
import { RegisterInput, LoginInput } from '../utils/validators';

// ─── Register 
export const register = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const result = await authService.registerUser(req.body as RegisterInput, res);
        res.status(201).json(result);
    } catch (err) {
        next(err);
    }
};

// ─── Login 
export const login = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const result = await authService.loginUser(req.body as LoginInput, res);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
};

// ─── Get Current User 
export const getMe = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authReq = req as AuthRequest;
        const result = await authService.getMe(authReq.user!.id);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
};

// ─── Refresh Token 
export const refreshToken = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const token = req.cookies?.refreshToken as string;
        const result = await authService.refreshAccessToken(token, res);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
};

// ─── Logout 
export const logout = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authReq = req as AuthRequest;
        const refreshTokenCookie = req.cookies?.refreshToken as string | undefined;

        const result = await authService.logoutUser(
            authReq.user!.id,
            authReq.token!,
            refreshTokenCookie,
            res
        );
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
};
