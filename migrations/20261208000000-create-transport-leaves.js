"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("transport_leaves", {
      id: {
        type: Sequelize.BIGINT,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      school_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "schools",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      student_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "students",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      leave_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      trip_type: {
        type: Sequelize.ENUM("pickup", "drop", "both"),
        allowNull: false,
        defaultValue: "both",
      },
      reason: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM("pending", "accepted", "rejected"),
        allowNull: false,
        defaultValue: "pending",
      },
      created_by: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      reviewed_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      reviewedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      staff_remarks: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      trash: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      deletedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal(
          "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
        ),
      },
    });

    // Generated column for MySQL-safe uniqueness across active (non-soft-deleted) rows only.
    // NULL values do not collide in MySQL UNIQUE indexes, so soft-deleted rows allow replacement requests.
    await queryInterface.sequelize.query(
      "ALTER TABLE `transport_leaves` ADD COLUMN `active_flag` TINYINT GENERATED ALWAYS AS (IF(`trash` = 0 AND `deletedAt` IS NULL, 1, NULL)) STORED"
    );

    await queryInterface.addIndex(
      "transport_leaves",
      ["student_id", "leave_date", "active_flag"],
      {
        unique: true,
        name: "transport_leaves_unique_active_student_date",
      }
    );

    await queryInterface.addIndex("transport_leaves", ["school_id"], {
      name: "transport_leaves_school_id_idx",
    });
    await queryInterface.addIndex("transport_leaves", ["student_id"], {
      name: "transport_leaves_student_id_idx",
    });
    await queryInterface.addIndex("transport_leaves", ["leave_date"], {
      name: "transport_leaves_leave_date_idx",
    });
    await queryInterface.addIndex("transport_leaves", ["status"], {
      name: "transport_leaves_status_idx",
    });
    await queryInterface.addIndex("transport_leaves", ["student_id", "leave_date"], {
      name: "transport_leaves_student_date_idx",
    });
    await queryInterface.addIndex("transport_leaves", ["trash"], {
      name: "transport_leaves_trash_idx",
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("transport_leaves");
  },
};
