import { DataTypes } from 'sequelize';
import { sequelize } from './database.js';

export const User = sequelize.define(
  'User',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    full_name: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING, allowNull: false },
    role: {
      type: DataTypes.ENUM('applicant', 'reviewer', 'admin'),
      allowNull: false,
      defaultValue: 'applicant',
    },
  },
  { tableName: 'users', timestamps: false }
);

export const Request = sequelize.define(
  'Request',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    applicant_id: { type: DataTypes.INTEGER, allowNull: false },
    reviewer_id: { type: DataTypes.INTEGER, allowNull: true },
    title: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    status: {
      type: DataTypes.ENUM(
        'draft',
        'submitted',
        'under_review',
        'needs_clarification',
        'reviewed',
        'validated',
        'rejected'
      ),
      allowNull: false,
      defaultValue: 'draft',
    },
    submitted_at: { type: DataTypes.STRING, allowNull: true },
    updated_at: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: () => new Date().toISOString(),
    },
  },
  { tableName: 'requests', timestamps: false }
);

export const Attachment = sequelize.define(
  'Attachment',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    request_id: { type: DataTypes.INTEGER, allowNull: false },
    uploaded_by: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    file_size: { type: DataTypes.INTEGER, allowNull: false },
    content: { type: DataTypes.BLOB, allowNull: false },
  },
  { tableName: 'attachments', timestamps: false }
);

export const AuditLog = sequelize.define(
  'AuditLog',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    request_id: { type: DataTypes.INTEGER, allowNull: true },
    actor_id: { type: DataTypes.INTEGER, allowNull: false },
    old_status: { type: DataTypes.STRING, allowNull: true },
    new_status: { type: DataTypes.STRING, allowNull: true },
    details: { type: DataTypes.TEXT, allowNull: true },
    occurred_at: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: () => new Date().toISOString(),
    },
  },
  { tableName: 'audit_logs', timestamps: false }
);

// Relațiile dintre tabele
User.hasMany(Request, { foreignKey: 'applicant_id', as: 'submittedRequests' });
Request.belongsTo(User, { foreignKey: 'applicant_id', as: 'applicant' });

User.hasMany(Request, { foreignKey: 'reviewer_id', as: 'assignedRequests' });
Request.belongsTo(User, { foreignKey: 'reviewer_id', as: 'reviewer' });

Request.hasMany(Attachment, { foreignKey: 'request_id', as: 'attachments' });
Attachment.belongsTo(Request, { foreignKey: 'request_id', as: 'request' });

Request.hasMany(AuditLog, { foreignKey: 'request_id', as: 'auditLogs' });
AuditLog.belongsTo(Request, { foreignKey: 'request_id', as: 'request' });
AuditLog.belongsTo(User, { foreignKey: 'actor_id', as: 'actor' });