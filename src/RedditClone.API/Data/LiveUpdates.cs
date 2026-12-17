using Microsoft.AspNetCore.Http.Features;

namespace RedditClone.API.Data;

// Событие не содержит пользовательских данных. После изменения клиент заново
// запрашивает открытый раздел со своими правами, подписками и голосами.
public sealed class LiveUpdates
{
    private TaskCompletionSource _next = NewSignal();

    private static TaskCompletionSource NewSignal() =>
        new(TaskCreationOptions.RunContinuationsAsynchronously);

    public void Publish() => Interlocked.Exchange(ref _next, NewSignal()).TrySetResult();

    public async Task Listen(HttpContext context)
    {
        context.Features.Get<IHttpResponseBodyFeature>()?.DisableBuffering();
        var response = context.Response;
        response.ContentType = "text/event-stream";
        response.Headers.CacheControl = "no-cache, no-store";
        response.Headers["X-Accel-Buffering"] = "no";
        var token = context.RequestAborted;
        var next = Volatile.Read(ref _next).Task;
        try
        {
            await response.WriteAsync("retry: 3000\ndata: connected\n\n", token);
            while (!token.IsCancellationRequested)
            {
                await response.Body.FlushAsync(token);
                try
                {
                    await next.WaitAsync(TimeSpan.FromSeconds(20), token);
                    next = Volatile.Read(ref _next).Task;
                    await response.WriteAsync("data: changed\n\n", token);
                }
                catch (TimeoutException)
                {
                    await response.WriteAsync(": keep-alive\n\n", token);
                }
            }
        }
        catch (OperationCanceledException) when (token.IsCancellationRequested) { }
    }
}
