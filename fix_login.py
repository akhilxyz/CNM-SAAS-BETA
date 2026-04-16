import re

with open('app/[locale]/(login)/login.tsx', 'r') as f:
    content = f.read()

# 1. Imports
content = content.replace(
    "import { Loader2, ArrowLeft, MessageCircle, CheckCircle2, ShieldCheck, Mail, Lock, User, Phone } from 'lucide-react';",
    "import { Loader2, ArrowLeft, MessageCircle, CheckCircle2, ShieldCheck, Mail, Lock, User, Phone, Eye, EyeOff } from 'lucide-react';"
)

# 2. State
content = content.replace(
    "const siteName = branding?.name || 'CNM';",
    "const siteName = branding?.name || 'CNM';\n\n  const [showPassword, setShowPassword] = useState(false);"
)

# 3. Main wrapper
content = content.replace(
    "bg-[#0a051a]",
    "bg-zinc-50 dark:bg-[#0a051a]"
)

# 4. Animated bg lines
content = content.replace(
    "bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)]",
    "bg-[linear-gradient(to_right,#00000005_1px,transparent_1px),linear-gradient(to_bottom,#00000005_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)]"
)

# 5. Form Container
content = content.replace(
    "bg-white/5 dark:bg-zinc-950/40 backdrop-blur-2xl border border-white/10 dark:border-zinc-800/50 shadow-[0_20px_50px_rgba(0,0,0,0.5)] rounded-[2.5rem] p-8 md:p-10 relative overflow-hidden group",
    "bg-white dark:bg-zinc-950/40 backdrop-blur-2xl border border-black/5 dark:border-zinc-800/50 shadow-[0_20px_50px_rgba(0,0,0,0.1)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)] rounded-[2.5rem] p-8 md:p-10 relative overflow-hidden group"
)

# 6. Logo box
content = content.replace(
    "border border-white/10 shadow-inner group-hover:border-white/30 transition-all",
    "border border-black/5 dark:border-white/10 shadow-inner group-hover:border-black/10 dark:group-hover:border-white/30 transition-all"
)

# 7. Headings
content = content.replace(
    "text-white text-center leading-tight",
    "text-zinc-900 dark:text-white text-center leading-tight"
)
content = content.replace(
    "from-white to-white/60",
    "from-zinc-900 to-zinc-600 dark:from-white dark:to-white/60"
)

# 8. All inputs classes
content = re.sub(
    r"bg-white/5 border-white/10 focus:bg-white/\[0\.07\] transition-all (.*?text-white.*?)",
    r"bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all \1",
    content
)
content = content.replace("text-white rounded-xl placeholder:text-zinc-600", "text-zinc-900 dark:text-white rounded-xl placeholder:text-zinc-400 dark:placeholder:text-zinc-600")
content = content.replace("text-white rounded-2xl focus:border", "text-zinc-900 dark:text-white rounded-2xl focus:border")

# 9. Password input toggle
password_block = """<Input id="password" name="password" type="password"
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      required minLength={8} maxLength={100}
                      className="h-12 bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all text-zinc-900 dark:text-white rounded-xl placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-[var(--brand-primary)]"
                      placeholder="••••••••"
                      defaultValue={state.password} />"""

password_block_replacement = """<div className="relative">
                      <Input id="password" name="password" type={showPassword ? "text" : "password"}
                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        required minLength={8} maxLength={100}
                        className="h-12 bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all text-zinc-900 dark:text-white rounded-xl placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-[var(--brand-primary)] pr-12"
                        placeholder="••••••••"
                        defaultValue={state.password} />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300 hover:bg-transparent"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>"""
content = content.replace('className="h-12 bg-white/5 border-white/10 focus:bg-white/[0.07] transition-all text-white rounded-xl placeholder:text-zinc-600', 'className="h-12 bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all text-zinc-900 dark:text-white rounded-xl placeholder:text-zinc-400 dark:placeholder:text-zinc-600')

# Need to accurately replace the password input
# Using regex to find the Password input
password_regex = r'<Input id="password" name="password" type="password"([\s\S]*?)defaultValue=\{state\.password\} \/>'
def replace_password(match):
    inner = match.group(1)
    inner = inner.replace('className="h-12', 'className="h-12 pr-12')
    return f"""<div className="relative">
                      <Input id="password" name="password" type={{showPassword ? "text" : "password"}}{inner}defaultValue={{state.password}} />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300 hover:bg-transparent"
                        onClick={{() => setShowPassword(!showPassword)}}
                      >
                        {{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}}
                      </Button>
                    </div>"""

content = re.sub(password_regex, replace_password, content)

# Bottom borders
content = content.replace("border-t border-white/10", "border-t border-black/10 dark:border-white/10")
content = content.replace("border border-white/5 bg-white/[0.02]", "border border-black/5 dark:border-white/5 bg-black/[0.02] dark:bg-white/[0.02]")

with open('app/[locale]/(login)/login.tsx', 'w') as f:
    f.write(content)
