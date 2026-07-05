import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { User, UserDocument } from "./schemas/user.schema";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async create(dto: CreateUserDto): Promise<UserDocument> {
    const existing = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (existing) {
      throw new ConflictException("Email already registered");
    }
    const created = new this.userModel({
      email: dto.email,
      password_hash: dto.password,
      name: dto.name,
      role: dto.role ?? "user",
    });
    return created.save();
  }

  async findById(id: string): Promise<UserDocument> {
    const user = await this.userModel
      .findById(id)
      .select("+password_hash")
      .exec();
    if (!user) throw new NotFoundException("User not found");
    return user as UserDocument;
  }

  /** Used by auth: returns the user WITH the password hash for comparison. */
  async findByEmailWithPassword(email: string): Promise<UserDocument | null> {
    const user = await this.userModel
      .findOne({ email: email.toLowerCase() })
      .select("+password_hash")
      .exec();
    return user as UserDocument | null;
  }

  async findAll(): Promise<UserDocument[]> {
    return this.userModel.find().sort({ created_at: -1 });
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserDocument> {
    const user = await this.userModel.findById(id);
    if (!user) throw new NotFoundException("User not found");
    if (dto.email) user.email = dto.email;
    if (dto.name !== undefined) user.name = dto.name;
    // Setting password_hash triggers the bcrypt pre-save hook.
    if (dto.password) user.password_hash = dto.password;
    return user.save();
  }

  async delete(id: string): Promise<void> {
    const res = await this.userModel.deleteOne({ _id: id });
    if (res.deletedCount === 0) throw new NotFoundException("User not found");
  }

  async touchLastLogin(id: string): Promise<void> {
    await this.userModel.updateOne({ _id: id }, { last_login_at: new Date() });
  }
}
