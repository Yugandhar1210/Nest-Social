import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SignUpDto } from './dto/sign-up.dto';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { SignInDto } from './dto/sign-in.dto';
import { UserService } from 'src/user/user.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from 'src/user/entities/user.entity';

const SALT = 10;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private jwtService: JwtService,
    private userService: UserService,
  ) {}

  async signUp(signUpDto: SignUpDto) {
    const { email, name, password } = signUpDto;

    const userByEmail = await this.userRepository.findOne({
      where: { email },
    });
    if (userByEmail) {
      throw new BadRequestException('Email already in use!');
    }

    // Create a new user
    const hashedPassword = await bcrypt.hash(password, SALT);

    const user = this.userRepository.create({
      email,
      name,
      password: hashedPassword,
    });

    const savedUser = await this.userRepository.save(user);
    const savedUserId = this.ensureString(
      savedUser.id,
      'User identifier is invalid',
    );
    const savedUserName = this.ensureString(
      savedUser.name,
      'User name is invalid',
    );
    const savedUserEmail = this.ensureString(
      savedUser.email,
      'User email is invalid',
    );

    const savedUserRole = savedUser.role;
    const savedUserIsActive = savedUser.isActive;

    // Generate JWT
    const payload = {
      _id: savedUserId,
      name: savedUserName,
      email: savedUserEmail,
      role: savedUserRole,
      isActive: savedUserIsActive,
    };
    const accessToken = await this.jwtService.signAsync(payload);
    const responseUser = await this.userService.getCurrentUser(savedUserId);

    return { user: responseUser, accessToken };
  }

  async signIn(signInDto: SignInDto) {
    const { email, password } = signInDto;
    // 1) Find user by email (include password even though column hides it by default)
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();
    if (!user) {
      throw new NotFoundException('Bad Credentials');
    }

    if (!user.isActive) {
      throw new BadRequestException('Your account has no longer active');
    }

    // 2) Check for password
    const storedPassword = this.ensureString(
      user.password,
      'User password is invalid',
    );
    const isMatch = await bcrypt.compare(password, storedPassword);
    if (!isMatch) {
      throw new NotFoundException('Bad Credentials');
    }
    // 3) Generate JWT
    // Generate JWT
    const userId = this.ensureString(user.id, 'User identifier is invalid');
    const userName = this.ensureString(user.name, 'User name is invalid');
    const userEmail = this.ensureString(user.email, 'User email is invalid');

    const userRole = user.role;
    const userIsActive = user.isActive;
    const payload = {
      _id: userId,
      name: userName,
      email: userEmail,
      role: userRole,
      isActive: userIsActive,
    };
    const accessToken = await this.jwtService.signAsync(payload);
    const responseUser = await this.userService.getCurrentUser(userId);

    return { user: responseUser, accessToken };
  }

  findAll() {
    return `This action returns all auth`;
  }

  findOne(id: number) {
    return `This action returns a #${id} auth`;
  }

  remove(id: number) {
    return `This action removes a #${id} auth`;
  }

  private ensureString(value: unknown, errorMessage: string): string {
    if (typeof value === 'string') {
      return value;
    }

    throw new BadRequestException(errorMessage);
  }
}
