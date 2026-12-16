
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
} from 'class-validator';

export class AdminLoginDto {
  @IsEmail({}, {
    message: 'Please enter a valid email address.',
  })
  @IsNotEmpty({
    message: 'Email address is required.',
  })
  email!: string;

  @IsString({
    message: 'Password must be a valid string.',
  })
  @IsNotEmpty({
    message: 'Password is required.',
  })
  @MinLength(8, {
    message: 'Password must contain at least 8 characters.',
  })
  password!: string;
  
}
