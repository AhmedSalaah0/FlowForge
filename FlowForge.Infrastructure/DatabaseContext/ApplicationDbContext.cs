using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.IdentityEntities;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace FlowForge.Infrastructure.DatabaseContext
{
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser, ApplicationRole, Guid>, IDataProtectionKeyContext
    {
        public ApplicationDbContext(DbContextOptions options) : base(options) { }
        public virtual DbSet<Project> Projects { get; set; }
        public virtual DbSet<ProjectTask> Tasks { get; set; }
        public virtual DbSet<ProjectSection> Sections { get; set; }
        public virtual DbSet<ProjectMember> ProjectMembers { get; set; }
        public virtual DbSet<Notification> Notifications { get; set; }
        public virtual DbSet<UserAiSettings> UserAiSettings { get; set; }
        public DbSet<DataProtectionKey> DataProtectionKeys { get; set; } = null!;

        protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
        {
            base.ConfigureConventions(configurationBuilder);
            configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
            configurationBuilder.Properties<DateTime?>().HaveConversion<NullableUtcDateTimeConverter>();
        }

        private sealed class UtcDateTimeConverter : ValueConverter<DateTime, DateTime>
        {
            public UtcDateTimeConverter()
                : base(
                    v => v.Kind == DateTimeKind.Local ? v.ToUniversalTime() : DateTime.SpecifyKind(v, DateTimeKind.Utc),
                    v => DateTime.SpecifyKind(v, DateTimeKind.Utc))
            {
            }
        }

        private sealed class NullableUtcDateTimeConverter : ValueConverter<DateTime?, DateTime?>
        {
            public NullableUtcDateTimeConverter()
                : base(
                    v => v.HasValue ? (v.Value.Kind == DateTimeKind.Local ? v.Value.ToUniversalTime() : DateTime.SpecifyKind(v.Value, DateTimeKind.Utc)) : null,
                    v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : null)
            {
            }
        }
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<Project>().ToTable("Projects").HasKey(p => p.ProjectId);

            modelBuilder.Entity<Project>()
                .HasOne(p => p.CreatedBy)
                .WithMany()
                .HasForeignKey(p => p.CreatedById)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<Project>()
                .HasMany(p => p.ProjectMembers)
                .WithOne(pm => pm.Project)
                .HasForeignKey(pm => pm.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Project>()
                .HasMany(p => p.Sections)
                .WithOne()
                .HasForeignKey(s => s.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<ProjectSection>().ToTable("ProjectSections").HasKey(s => s.SectionId);

            modelBuilder.Entity<ProjectSection>()
                .HasOne(s => s.CreatedBy)
                .WithMany()
                .HasForeignKey(s => s.CreatedById)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<ProjectSection>()
                .HasMany(s => s.Tasks)
                .WithOne(t => t.Section)
                .HasForeignKey(t => t.SectionId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<ProjectTask>().ToTable("ProjectTasks").HasKey(t => t.TaskId);

            modelBuilder.Entity<ProjectTask>()
                .Property(t => t.Order)
                .HasPrecision(18, 2);

            modelBuilder.Entity<ProjectTask>()
                .HasOne(t => t.Project)
                .WithMany()
                .HasForeignKey(t => t.ProjectId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<ProjectTask>()
                .HasOne(t => t.CreatedBy)
                .WithMany()
                .HasForeignKey(t => t.CreatedById)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<ProjectTask>()
                .HasOne(t => t.Assignee)
                .WithMany()
                .HasForeignKey(t => new { t.AssigneeId, t.ProjectId })
                .HasPrincipalKey(pm => new { pm.MemberId, pm.ProjectId })
                .OnDelete(DeleteBehavior.Restrict);
            
            modelBuilder.Entity<ProjectMember>()
                .HasKey(pm => new { pm.MemberId, pm.ProjectId });

            modelBuilder.Entity<ProjectMember>()
                .HasOne(pm => pm.Member)
                .WithMany(u => u.ProjectMembers)
                .HasForeignKey(pm => pm.MemberId);

            modelBuilder.Entity<ProjectMember>()
                .HasOne(pm => pm.Project)
                .WithMany(p => p.ProjectMembers)
                .HasForeignKey(pm => pm.ProjectId);

            modelBuilder.Entity<Notification>().HasKey(n => n.NotificationId);

            modelBuilder.Entity<Notification>()
                .HasOne(n => n.Receiver)
                .WithMany()
                .HasForeignKey(n => n.ReceiverId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Notification>()
                .HasOne(n => n.Sender)
                .WithMany()
                .HasForeignKey(n => n.SenderId)
                .OnDelete(DeleteBehavior.NoAction);

            modelBuilder.Entity<Notification>()
                .HasOne(n => n.Project)
                .WithMany()
                .HasForeignKey(n => n.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<UserAiSettings>().ToTable("UserAiSettings").HasKey(s => s.UserId);

            modelBuilder.Entity<UserAiSettings>()
                .Property(s => s.Provider)
                .IsRequired();

            modelBuilder.Entity<UserAiSettings>()
                .Property(s => s.EncryptedApiKey)
                .HasMaxLength(4096);

            modelBuilder.Entity<UserAiSettings>()
                .Property(s => s.KeyHint)
                .HasMaxLength(32);

            modelBuilder.Entity<UserAiSettings>()
                .Property(s => s.Model)
                .HasMaxLength(200);

            modelBuilder.Entity<UserAiSettings>()
                .Property(s => s.CustomEndpoint)
                .HasMaxLength(500);

            modelBuilder.Entity<UserAiSettings>()
                .Property(s => s.UpdatedAtUtc)
                .IsRequired();

            modelBuilder.Entity<UserAiSettings>()
                .HasOne(s => s.User)
                .WithOne()
                .HasForeignKey<UserAiSettings>(s => s.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        }


    }
}
