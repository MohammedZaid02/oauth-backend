import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcrypt';

// ─── Interface 
export interface IUser extends Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    email: string;
    password: string;
    role: 'user' | 'admin';
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    comparePassword(candidate: string): Promise<boolean>;
}

// ─── Schema 
const userSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: [true, 'Name is required'],
            trim: true,
            minlength: [2, 'Name must be at least 2 characters'],
            maxlength: [100, 'Name cannot exceed 100 characters'],
        },
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address'],
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
            minlength: [8, 'Password must be at least 8 characters'],
            // Never select password by default; caller must explicitly request it
            select: false,
        },
        role: {
            type: String,
            enum: ['user', 'admin'],
            default: 'user',
        },
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
        versionKey: false,
        // Transform _id → id in JSON output
        toJSON: {
            transform(_doc, ret) {
                const r = ret as Record<string, unknown>;
                r['id'] = r['_id']?.toString();
                delete r['_id'];
                delete r['password']; // Never expose password hash in responses
            },
        },
    }
);

userSchema.pre<IUser>('save', async function (next) {
    
    if (!this.isModified('password')) return next();

   
    const saltRounds = 12;
    this.password = await bcrypt.hash(this.password, saltRounds);
    next();
});

// ─── Instance method 
userSchema.methods.comparePassword = async function (
    candidate: string
): Promise<boolean> {
    return bcrypt.compare(candidate, this.password);
};

const User = mongoose.model<IUser>('User', userSchema);
export default User;
