using ChemicalDashboard.Application.Interfaces.Data;
using ChemicalDashboard.Application.Interfaces.Repositories;
using Dapper;

namespace ChemicalDashboard.Infrastructure.Repositories;

/// <summary>
/// پیاده‌سازی ریپازیتوری احراز هویت با استفاده از Dapper و کوئری‌های پارامتری امن
/// </summary>
public sealed class AuthRepository : IAuthRepository
{
    private readonly IDbConnectionFactory _connectionFactory;

    public AuthRepository(IDbConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<UserRecord?> GetUserByUsernameAsync(string normalizedUsername, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT Id, Username, Password, FullName, Role, IsActive, CreatedAt, LastLoginAt
            FROM dbo.Users
            WHERE LOWER(LTRIM(RTRIM(Username))) = @Username;
            """;

        await using var connection = await _connectionFactory.CreateOpenConnectionAsync(cancellationToken);
        return await connection.QueryFirstOrDefaultAsync<UserRecord>(
            new CommandDefinition(sql, new { Username = normalizedUsername }, cancellationToken: cancellationToken));
    }

    public async Task<UserRecord?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT Id, Username, Password, FullName, Role, IsActive, CreatedAt, LastLoginAt
            FROM dbo.Users
            WHERE Id = @UserId;
            """;

        await using var connection = await _connectionFactory.CreateOpenConnectionAsync(cancellationToken);
        return await connection.QueryFirstOrDefaultAsync<UserRecord>(
            new CommandDefinition(sql, new { UserId = userId }, cancellationToken: cancellationToken));
    }

    public async Task UpdateLastLoginAtAsync(long userId, DateTime loginTimeUtc, CancellationToken cancellationToken = default)
    {
        const string sql = """
            UPDATE dbo.Users
            SET LastLoginAt = @LastLoginAt
            WHERE Id = @UserId;
            """;

        await using var connection = await _connectionFactory.CreateOpenConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(
            new CommandDefinition(sql, new { UserId = userId, LastLoginAt = loginTimeUtc }, cancellationToken: cancellationToken));
    }

    public async Task SaveRefreshTokenAsync(long userId, string tokenHash, DateTime expiresAtUtc, CancellationToken cancellationToken = default)
    {
        const string sql = """
            INSERT INTO dbo.RefreshTokens (UserId, TokenHash, ExpiresAt, CreatedAt)
            VALUES (@UserId, @TokenHash, @ExpiresAt, SYSUTCDATETIME());
            """;

        await using var connection = await _connectionFactory.CreateOpenConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(
            new CommandDefinition(sql, new { UserId = userId, TokenHash = tokenHash, ExpiresAt = expiresAtUtc }, cancellationToken: cancellationToken));
    }

    public async Task<RefreshTokenRecord?> GetRefreshTokenByHashAsync(string tokenHash, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT Id, UserId, TokenHash, ExpiresAt, CreatedAt, RevokedAt, ReplacedByTokenHash
            FROM dbo.RefreshTokens
            WHERE TokenHash = @TokenHash;
            """;

        await using var connection = await _connectionFactory.CreateOpenConnectionAsync(cancellationToken);
        return await connection.QueryFirstOrDefaultAsync<RefreshTokenRecord>(
            new CommandDefinition(sql, new { TokenHash = tokenHash }, cancellationToken: cancellationToken));
    }

    public async Task RevokeRefreshTokenAsync(long tokenId, string? replacedByTokenHash = null, CancellationToken cancellationToken = default)
    {
        const string sql = """
            UPDATE dbo.RefreshTokens
            SET RevokedAt = SYSUTCDATETIME(),
                ReplacedByTokenHash = @ReplacedByTokenHash
            WHERE Id = @TokenId AND RevokedAt IS NULL;
            """;

        await using var connection = await _connectionFactory.CreateOpenConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(
            new CommandDefinition(sql, new { TokenId = tokenId, ReplacedByTokenHash = replacedByTokenHash }, cancellationToken: cancellationToken));
    }

    public async Task RevokeAllUserRefreshTokensAsync(long userId, CancellationToken cancellationToken = default)
    {
        const string sql = """
            UPDATE dbo.RefreshTokens
            SET RevokedAt = SYSUTCDATETIME()
            WHERE UserId = @UserId AND RevokedAt IS NULL;
            """;

        await using var connection = await _connectionFactory.CreateOpenConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(
            new CommandDefinition(sql, new { UserId = userId }, cancellationToken: cancellationToken));
    }

    public async Task EnsureSeedAdminAsync(string username, string password, string fullName, CancellationToken cancellationToken = default)
    {
        const string sql = """
            IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Users' AND schema_id = SCHEMA_ID('dbo'))
            BEGIN
                CREATE TABLE dbo.Users (
                    Id BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    Username NVARCHAR(100) NOT NULL,
                    Password NVARCHAR(500) NOT NULL,
                    FullName NVARCHAR(200) NOT NULL,
                    Role NVARCHAR(50) NOT NULL CONSTRAINT DF_Users_Role DEFAULT N'User',
                    IsActive BIT NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT 1,
                    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME(),
                    LastLoginAt DATETIME2 NULL,
                    CONSTRAINT UQ_Users_Username UNIQUE (Username)
                );
            END

            IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'RefreshTokens' AND schema_id = SCHEMA_ID('dbo'))
            BEGIN
                CREATE TABLE dbo.RefreshTokens (
                    Id BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    UserId BIGINT NOT NULL,
                    TokenHash NVARCHAR(500) NOT NULL,
                    ExpiresAt DATETIME2 NOT NULL,
                    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_RefreshTokens_CreatedAt DEFAULT SYSUTCDATETIME(),
                    RevokedAt DATETIME2 NULL,
                    ReplacedByTokenHash NVARCHAR(500) NULL,
                    CONSTRAINT FK_RefreshTokens_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE
                );

                CREATE INDEX IX_RefreshTokens_TokenHash ON dbo.RefreshTokens(TokenHash);
                CREATE INDEX IX_RefreshTokens_UserId ON dbo.RefreshTokens(UserId);
            END

            IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE LOWER(LTRIM(RTRIM(Username))) = @NormalizedUsername)
            BEGIN
                INSERT INTO dbo.Users (Username, Password, FullName, Role, IsActive, CreatedAt)
                VALUES (@Username, @Password, @FullName, N'Admin', 1, SYSUTCDATETIME());
            END
            """;

        await using var connection = await _connectionFactory.CreateOpenConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(
            new CommandDefinition(
                sql,
                new
                {
                    NormalizedUsername = username.Trim().ToLowerInvariant(),
                    Username = username.Trim(),
                    Password = password,
                    FullName = fullName
                },
                cancellationToken: cancellationToken));
    }
}
