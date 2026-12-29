package com.cdlishengmetal.app.ui

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Shapes
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp

/** The same colours as the web pages. */
object Ink {
    val text = Color(0xFF17324F)
    val soft = Color(0xFF52647A)
    val link = Color(0xFF0B4A94)
    val night = Color(0xFF04234C)
    val navy = Color(0xFF0A3D7C)
    val flame = Color(0xFFC2480F)
    val line = Color(0xFFDBE4EE)
    val tint = Color(0xFFF4F7FB)
    val good = Color(0xFF1F6B43)
    val goodTint = Color(0xFFE4F3EA)
    val bad = Color(0xFFA8321A)
    val badTint = Color(0xFFFDEADD)
}

@Composable
fun LishengTheme(content: @Composable () -> Unit) = MaterialTheme(
    colorScheme = lightColorScheme(
        primary = Ink.link, onPrimary = Color.White, secondary = Ink.navy, tertiary = Ink.flame, error = Ink.bad,
        background = Ink.tint, onBackground = Ink.text, surface = Color.White, onSurface = Ink.text, onSurfaceVariant = Ink.soft,
        surfaceContainer = Color.White, surfaceContainerHigh = Color.White, surfaceContainerHighest = Color(0xFFE9EFF6),
        inverseSurface = Color(0xFF14283F), inverseOnSurface = Color.White, inversePrimary = Color(0xFF9CC7F5),
        secondaryContainer = Color(0xFFE1EDFA), onSecondaryContainer = Ink.link, outline = Color(0xFF8496AA), outlineVariant = Ink.line,
    ),
    shapes = Shapes(small = RoundedCornerShape(6.dp), medium = RoundedCornerShape(8.dp), large = RoundedCornerShape(10.dp)),
    content = content,
)

@Composable
fun Panel(modifier: Modifier = Modifier, padding: PaddingValues = PaddingValues(16.dp), content: @Composable ColumnScope.() -> Unit) =
    Surface(modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium, border = BorderStroke(1.dp, Ink.line)) {
        Column(Modifier.padding(padding), verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
    }

@Composable
fun Glyph(@DrawableRes id: Int, words: String? = null, tint: Color = Color.Unspecified, modifier: Modifier = Modifier) =
    if (tint == Color.Unspecified) Icon(painterResource(id), words, modifier.size(22.dp)) else Icon(painterResource(id), words, modifier.size(22.dp), tint)

@Composable
fun BigButton(text: String, enabled: Boolean = true, @DrawableRes icon: Int? = null, onClick: () -> Unit) =
    Button(onClick, Modifier.fillMaxWidth().heightIn(min = 52.dp), enabled, MaterialTheme.shapes.small) {
        icon?.let { Glyph(it, modifier = Modifier.padding(end = 6.dp)) }
        Text(text, style = MaterialTheme.typography.titleMedium)
    }

@Composable
fun QuietButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) =
    OutlinedButton(onClick, modifier.heightIn(min = 48.dp), enabled, MaterialTheme.shapes.small) { Text(text) }

@Composable
fun Hint(text: String, modifier: Modifier = Modifier, color: Color = Ink.soft) =
    Text(text, modifier, color, style = MaterialTheme.typography.bodyMedium)
