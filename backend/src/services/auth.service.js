import User from '../models/User.js';
import { randomBytes } from 'node:crypto';
import { ROLES } from '../constants/roles.js';
import AppError from '../utils/AppError.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { signAccessToken, getTokenExpirySeconds } from '../utils/jwt.js';
import { serializeAuthenticatedUser } from '../utils/serializers.js';

const rounds = (value) => Number(value ?? process.env.BCRYPT_ROUNDS ?? 12);

export function createAuthService({ UserModel = User, passwordHasher = hashPassword, passwordComparer = comparePassword, tokenSigner = signAccessToken, tokenExpiry = getTokenExpirySeconds, bcryptRounds = process.env.BCRYPT_ROUNDS } = {}) {
  let timingHashPromise;
  return {
    async register(input) {
      const email = input.email.trim().toLowerCase();
      if (await UserModel.findOne({ email })) throw new AppError('Ya existe una cuenta con ese correo electrónico.', 409);
      const password = await passwordHasher(input.password, rounds(bcryptRounds));
      try {
        const user = await UserModel.create({ firstName: input.firstName, lastName: input.lastName, email, phone: input.phone, password, role: ROLES.CLIENT, active: true, companyName: input.companyName, documentType: input.documentType, documentNumber: input.documentNumber });
        return serializeAuthenticatedUser(user);
      } catch (error) {
        if (error?.code === 11000) throw new AppError('Ya existe una cuenta con ese correo electrónico.', 409);
        throw error;
      }
    },
    async login({ email: rawEmail, password }) {
      const email = rawEmail.trim().toLowerCase();
      timingHashPromise ??= passwordHasher(randomBytes(32).toString('base64url'), rounds(bcryptRounds));
      const timingHash = await timingHashPromise;
      const user = await UserModel.findOne({ email }).select('+password +tokenVersion');
      const matched = await passwordComparer(password, user?.password || timingHash);
      if (!user || !matched) throw new AppError('Credenciales incorrectas.', 401);
      if (!user.active) throw new AppError('La cuenta está inactiva. Contacte con el administrador.', 403);
      user.lastLogin = new Date();
      await user.save();
      const accessToken = tokenSigner(user);
      return { accessToken, tokenType: 'Bearer', expiresIn: tokenExpiry(), user: serializeAuthenticatedUser(user) };
    },
  };
}

export const authService = createAuthService();
