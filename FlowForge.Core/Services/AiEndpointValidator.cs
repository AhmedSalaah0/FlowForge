using System.Net;
using System.Net.Sockets;

namespace FlowForge.Core.Services;

public sealed class AiEndpointBlockedException(string message) : HttpRequestException(message);

public static class AiEndpointValidator
{
    public const int MaxEndpointLength = 500;

    public static (bool IsValid, Uri? NormalizedUri, string? ErrorMessage) ValidateAndNormalizeCustomEndpoint(string? rawEndpoint)
    {
        if (string.IsNullOrWhiteSpace(rawEndpoint))
        {
            return (false, null, "Custom endpoint URL is required.");
        }

        var trimmed = rawEndpoint.Trim();
        if (trimmed.Length > MaxEndpointLength)
        {
            return (false, null, $"Custom endpoint URL cannot exceed {MaxEndpointLength} characters.");
        }

        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri))
        {
            return (false, null, "Please enter a valid absolute HTTPS URL.");
        }

        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            return (false, null, "Custom endpoint URL must use HTTPS (https://).");
        }

        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            return (false, null, "Custom endpoint URL must not include embedded credentials.");
        }

        if (!string.IsNullOrEmpty(uri.Fragment))
        {
            return (false, null, "Custom endpoint URL must not contain a URL fragment (#).");
        }

        if (uri.Port != 443 && uri.Port < 1024)
        {
            return (false, null, "Custom endpoint URL port must be 443 or 1024 or higher.");
        }

        var host = uri.DnsSafeHost;
        if (IsBlockedHostname(host))
        {
            return (false, null, "Custom endpoint host cannot be localhost or an internal hostname.");
        }

        if (IPAddress.TryParse(host, out var ip) && IsBlockedIpAddress(ip))
        {
            return (false, null, "Custom endpoint cannot point to a private, loopback, or reserved IP address.");
        }

        var builder = new UriBuilder(uri);
        var trimmedPath = (builder.Path ?? string.Empty).TrimEnd('/');
        if (!trimmedPath.EndsWith("/chat/completions", StringComparison.OrdinalIgnoreCase))
        {
            builder.Path = string.IsNullOrEmpty(trimmedPath)
                ? "/chat/completions"
                : $"{trimmedPath}/chat/completions";
        }
        else
        {
            builder.Path = trimmedPath;
        }

        var normalizedUri = builder.Uri;
        if (normalizedUri.AbsoluteUri.Length > MaxEndpointLength)
        {
            return (false, null, $"Normalized endpoint URL cannot exceed {MaxEndpointLength} characters.");
        }

        return (true, normalizedUri, null);
    }

    public static Uri DeriveModelsEndpointUri(Uri chatCompletionsUri)
    {
        var builder = new UriBuilder(chatCompletionsUri);
        var trimmedPath = (builder.Path ?? string.Empty).TrimEnd('/');
        const string suffix = "/chat/completions";

        if (trimmedPath.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
        {
            var basePath = trimmedPath[..^suffix.Length];
            builder.Path = string.IsNullOrEmpty(basePath) ? "/models" : $"{basePath}/models";
        }
        else
        {
            builder.Path = string.IsNullOrEmpty(trimmedPath) ? "/models" : $"{trimmedPath}/models";
        }

        return builder.Uri;
    }

    public static bool HasSameOrigin(Uri a, Uri b)
    {
        return string.Equals(a.Scheme, b.Scheme, StringComparison.OrdinalIgnoreCase)
            && string.Equals(a.IdnHost, b.IdnHost, StringComparison.OrdinalIgnoreCase)
            && a.Port == b.Port;
    }

    public static bool IsBlockedHostname(string? host)
    {
        if (string.IsNullOrWhiteSpace(host))
        {
            return true;
        }

        var normalized = host.Trim().TrimEnd('.').ToLowerInvariant();
        if (string.IsNullOrEmpty(normalized))
        {
            return true;
        }

        return normalized == "localhost"
            || normalized.EndsWith(".localhost", StringComparison.Ordinal)
            || normalized.EndsWith(".local", StringComparison.Ordinal)
            || normalized.EndsWith(".internal", StringComparison.Ordinal);
    }

    public static bool IsBlockedIpAddress(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        if (IPAddress.IsLoopback(address))
        {
            return true;
        }

        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            var b = address.GetAddressBytes();
            // 0.0.0.0/8 ("This" network)
            if (b[0] == 0) return true;
            // 10.0.0.0/8 (RFC1918 private)
            if (b[0] == 10) return true;
            // 100.64.0.0/10 (CGNAT RFC6598)
            if (b[0] == 100 && b[1] >= 64 && b[1] <= 127) return true;
            // 127.0.0.0/8 (loopback)
            if (b[0] == 127) return true;
            // 169.254.0.0/16 (link-local & cloud metadata)
            if (b[0] == 169 && b[1] == 254) return true;
            // 172.16.0.0/12 (RFC1918 private)
            if (b[0] == 172 && b[1] >= 16 && b[1] <= 31) return true;
            // 192.0.0.0/24 (IETF protocol assignments)
            if (b[0] == 192 && b[1] == 0 && b[2] == 0) return true;
            // 192.0.2.0/24 (TEST-NET-1)
            if (b[0] == 192 && b[1] == 0 && b[2] == 2) return true;
            // 192.168.0.0/16 (RFC1918 private)
            if (b[0] == 192 && b[1] == 168) return true;
            // 198.18.0.0/15 (benchmarking)
            if (b[0] == 198 && (b[1] == 18 || b[1] == 19)) return true;
            // 198.51.100.0/24 (TEST-NET-2)
            if (b[0] == 198 && b[1] == 51 && b[2] == 100) return true;
            // 203.0.113.0/24 (TEST-NET-3)
            if (b[0] == 203 && b[1] == 0 && b[2] == 113) return true;
            // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved / broadcast)
            if (b[0] >= 224) return true;

            return false;
        }

        if (address.AddressFamily == AddressFamily.InterNetworkV6)
        {
            if (address.Equals(IPAddress.IPv6Any)
                || address.Equals(IPAddress.IPv6Loopback)
                || address.IsIPv6LinkLocal
                || address.IsIPv6SiteLocal
                || address.IsIPv6Multicast
                || address.IsIPv6Teredo)
            {
                return true;
            }

            var b = address.GetAddressBytes();
            // fc00::/7 (Unique Local Addresses)
            if ((b[0] & 0xFE) == 0xFC) return true;
            // fe80::/10 (Link-local)
            if (b[0] == 0xFE && (b[1] & 0xC0) == 0x80) return true;
            // 100::/64 (Discard-only)
            if (b[0] == 0x01 && b[1] == 0x00 && b[2] == 0x00 && b[3] == 0x00 &&
                b[4] == 0x00 && b[5] == 0x00 && b[6] == 0x00 && b[7] == 0x00)
            {
                return true;
            }
            // 2001:db8::/32 (Documentation)
            if (b[0] == 0x20 && b[1] == 0x01 && b[2] == 0x0D && b[3] == 0xB8)
            {
                return true;
            }
            // 64:ff9b::/96 (RFC 6052 NAT64 well-known prefix -> validate embedded IPv4)
            if (b[0] == 0x00 && b[1] == 0x64 && b[2] == 0xFF && b[3] == 0x9B &&
                b[4] == 0x00 && b[5] == 0x00 && b[6] == 0x00 && b[7] == 0x00 &&
                b[8] == 0x00 && b[9] == 0x00 && b[10] == 0x00 && b[11] == 0x00)
            {
                var embeddedIpv4 = new IPAddress([b[12], b[13], b[14], b[15]]);
                return IsBlockedIpAddress(embeddedIpv4);
            }

            return false;
        }

        return true;
    }

    public static void ValidateResolvedAddresses(IPAddress[]? addresses)
    {
        if (addresses == null || addresses.Length == 0)
        {
            throw new AiEndpointBlockedException("Could not resolve any IP addresses for the AI endpoint.");
        }

        foreach (var address in addresses)
        {
            if (IsBlockedIpAddress(address))
            {
                throw new AiEndpointBlockedException("The AI endpoint resolves to a private, loopback, or reserved IP address.");
            }
        }
    }

    public static async ValueTask<Stream> ConnectWithSsrfValidationAsync(
        SocketsHttpConnectionContext context,
        CancellationToken ct)
    {
        var host = context.DnsEndPoint.Host;
        var port = context.DnsEndPoint.Port;

        if (port != 443 && port < 1024)
        {
            throw new AiEndpointBlockedException("AI endpoint port is not permitted.");
        }

        if (IsBlockedHostname(host))
        {
            throw new AiEndpointBlockedException("AI endpoint hostname is not permitted.");
        }

        IPAddress[] addresses;
        if (IPAddress.TryParse(host, out var literalIp))
        {
            addresses = [literalIp];
        }
        else
        {
            addresses = await Dns.GetHostAddressesAsync(host, ct);
        }

        ValidateResolvedAddresses(addresses);

        Exception? lastException = null;
        foreach (var ip in addresses)
        {
            var socket = new Socket(ip.AddressFamily, SocketType.Stream, ProtocolType.Tcp)
            {
                NoDelay = true
            };

            try
            {
                await socket.ConnectAsync(ip, port, ct);
                return new NetworkStream(socket, ownsSocket: true);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                lastException = ex;
                socket.Dispose();
            }
            catch
            {
                socket.Dispose();
                throw;
            }
        }

        throw new HttpRequestException($"Unable to connect to {host}:{port}.", lastException);
    }
}
