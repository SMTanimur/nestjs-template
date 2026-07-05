import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { UsersService } from "./users.service";
import { UpdateUserDto } from "./dto/update-user.dto";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";

@ApiTags("users")
@ApiBearerAuth("access-token")
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @UseGuards(RolesGuard)
  @Roles("admin")
  @ApiOperation({ summary: "List all users (admin only)" })
  findAll() {
    return this.users.findAll();
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a user by id" })
  findOne(@Param("id") id: string) {
    return this.users.findById(id);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a user (email / name / password)" })
  update(@Param("id") id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RolesGuard)
  @Roles("admin")
  @ApiOperation({ summary: "Delete a user (admin only)" })
  async remove(@Param("id") id: string) {
    await this.users.delete(id);
  }
}
